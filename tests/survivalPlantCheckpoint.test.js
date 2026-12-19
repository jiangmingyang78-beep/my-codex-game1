import assert from "node:assert/strict";
import test from "node:test";
import { portable, shardCodecs } from "@/adapters/storage/codecs";
import { pack, pointerFor } from "@/adapters/storage/manifest";
import { openWorld } from "@/adapters/storage/world";
import { createMemoryStorage } from "@/core/storage";
import { deserializePlants } from "@/systems/survival/plantSystem";
import { farm, saveApi } from "./fixtures/survivalFarm.js";
import { getTestSystems } from "./fixtures/testFactories";

function checkpoint(t) {
  const f = farm(42);
  const api = saveApi(t, f.run);
  f.plant("snow_berry_bush");
  f.act("chopPlant");
  f.plant("frost_pine").hp = 2;
  f.act("chopPlant");
  const raw = api.serializeSave();
  const current = JSON.parse(raw);
  assert.equal(current.version, 8);
  assert.equal(current.survival.generationVersion, 6);
  const damaged = [undefined, null, [], {}, { rng: -1 }, { rng: "1" }].map(
    (plantLoot) =>
      JSON.stringify({
        ...current,
        survival: { ...current.survival, plantLoot },
      }),
  );
  return { f, api, raw, damaged };
}

test("damaged loot cursors block slot activation and import without replacing the archive", (t) => {
  const { api, raw, damaged } = checkpoint(t);
  const key = api.readSave("42").checkpoint.key;
  for (const bytes of damaged) {
    localStorage.setItem(key, bytes);
    assert.equal(api.readSave("42").status, "damaged");
    assert.equal(api.writeSave(), false);
    assert.equal(api.files.exportWorld("42"), bytes);
    assert.equal(localStorage.getItem(key), bytes);

    localStorage.setItem(key, raw);
    assert.throws(() => api.files.prepareWorld(portable("survival", bytes)));
    assert.equal(localStorage.getItem(key), raw);
  }
});

test("v6 rejects damaged loot imports, preserving the committed world and next drop", async (t) => {
  const { f, api, raw, damaged } = checkpoint(t);
  const storage = createMemoryStorage();
  const codecs = shardCodecs(getTestSystems(), api);
  const page = () =>
    openWorld({
      storage,
      worldId: "plant-checkpoint",
      env: "release",
      codecs,
      device: { metaUnlocks: [], unlockedHeroes: [] },
      exclusive: async (work) => work(() => {}),
    });
  const intent = {
    kind: "import",
    shard: "survival",
    txId: "valid",
    expectedRev: 0,
  };
  const file = portable("survival", raw);
  assert.equal(api.files.prepareWorld(file).id, "42");
  assert.equal((await page().write(intent, file)).status, "committed");
  const before = page().load();
  for (const bytes of damaged) {
    await assert.rejects(
      page().write(
        { ...intent, txId: "invalid", expectedRev: 1 },
        portable("survival", bytes),
      ),
      /invalid survival/,
    );
    assert.deepEqual(page().load(), before);
  }
  function finish() {
    f.drops.length = 0;
    f.act("chopPlant");
    assert.ok(f.drops[0].wood);
    return { drops: [...f.drops], cursor: f.run.survival.plantLoot.rng };
  }
  const expected = finish();
  localStorage.setItem(api.readSave("42").checkpoint.key, raw);
  const restored = api.hydrateLoadedSave(JSON.parse(page().load().raw));
  for (const save of [api.readSave("42").save, restored]) {
    f.run.survival = save.survival;
    f.run.plantRegistry = deserializePlants(save.survival.plants);
    assert.deepEqual(finish(), expected);
  }

  // A pre-existing shard can have valid checksums yet lack a usable cursor.
  const manifestKey = before.current.scope + ":manifest";
  for (const bytes of damaged) {
    const current = structuredClone(before.current);
    const pointer = pointerFor(null, "survival", current.rev, bytes);
    current.shards.survival = pointer;
    const shardKey = current.scope + ":survival:" + pointer.slot;
    const manifest = pack(manifestKey, current);
    storage.setItem(shardKey, bytes);
    storage.setItem(manifestKey, manifest);
    assert.throws(() => page().load(), /invalid survival/);
    assert.equal(storage.getItem(shardKey), bytes);
    assert.equal(storage.getItem(manifestKey), manifest);
  }
});
