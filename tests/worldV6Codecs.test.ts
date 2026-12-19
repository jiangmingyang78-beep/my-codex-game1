import { test } from "node:test";
import assert from "node:assert/strict";
import { shardCodecs } from "@/adapters/storage/codecs";
import { openWorld } from "@/adapters/storage/world";
import { createMemoryStorage } from "@/core/storage";
import { encodeRun, parseEnvelope } from "@/core/runArchive";
import { parseSurvivalFile } from "@/core/survivalSaveTransfer";
import { freshForest } from "@/features/forestEdge/sim/state";
import { createSaveCodec } from "@/survival/saveCodec.js";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

const codecs = shardCodecs(
  getTestSystems(),
  createSaveCodec({
    contentById: new Map([["s:wood", { group: "stock", key: "wood" }]]),
    contentId: (group: string, key: string) => (group === "stock" ? "s:" + key : key),
    stockLabels: { wood: "Wood" },
    defaultQuickbar: [null],
    initialStock: { wood: 0 },
    henId: "hen",
    sheepId: "sheep",
    plotId: "plot",
    wateringCanId: "water",
    wheatCropId: "wheat",
    tuning: {},
    SAVE_VERSION: 8,
  }),
);
const storage = createMemoryStorage({ "emberwood:forest-edge:v1": "legacy" });
const page = (worldId: string) =>
  openWorld({
    storage,
    worldId,
    env: "release",
    codecs,
    device: { metaUnlocks: [], unlockedHeroes: [] },
    exclusive: async (work) => work(() => {}),
  });
test("v6 validates synthetic migration inputs and round-trips current portable files", async () => {
  const adventure = JSON.parse(encodeRun(createTestRun(), 17));
  adventure.schemaVersion = adventure.state.schemaVersion = 3;
  const survival = {
    version: 1,
    hero: { x: 1, y: 2, hp: 4 },
    survival: { age: 10, stock: { wood: 2 }, plots: {}, animals: [], builds: {} },
  };
  const forest = freshForest();
  for (const [shard, input, version] of [
    ["survival", survival, 8],
    ["adventure", adventure, 4],
    ["forest", forest, 1],
  ] as const) {
    const p = page(shard),
      intent = { kind: "import", shard, txId: "legacy", expectedRev: 0 } as const;
    await p.write(intent, JSON.stringify(input));
    assert.equal((await p.write(intent, JSON.stringify(input))).status, "committed");
    const saved = page(shard).load();
    assert.equal(saved.current?.version, 6);
    assert.equal(saved.current?.shards[shard]?.payloadVersion, version);
    const file = p.exportShard(shard);
    if (shard === "adventure") {
      const parsed = parseEnvelope(file);
      assert.ok(parsed.ok);
      assert.equal(parsed.state.schemaVersion, 4);
    } else if (shard === "survival") {
      const { payload } = parseSurvivalFile(file, null);
      assert.equal(payload.version, 8);
      assert.equal(payload.survival.age, 20);
    } else assert.equal(JSON.parse(file).version, 1);
    // Check the current export in a fresh world without relying on a previous version's writer.
    const target = "roundtrip-" + shard;
    const imported = await page(target).write({ ...intent, txId: "current" }, file);
    assert.equal(imported.status, "committed");
    const reopened = page(target);
    const copy = reopened.load();
    assert.equal(copy.current?.active, shard);
    assert.equal(copy.current?.shards[shard]?.payloadVersion, version);
    assert.deepEqual(JSON.parse(copy.raw!), JSON.parse(saved.raw!));
    assert.deepEqual(JSON.parse(reopened.exportShard(shard)), JSON.parse(file));
    assert.deepEqual(page(shard).load().current, saved.current);
    await assert.rejects(p.write({ ...intent, txId: "bad", expectedRev: 1 }, "{}"));
    assert.equal(page(shard).load().raw, saved.raw);
  }
  assert.equal(storage.getItem("emberwood:forest-edge:v1"), "legacy");
});

test("fixed in-memory storage simulation and fresh handle load are measured separately", async (t) => {
  const raw = JSON.stringify(freshForest()),
    p = page("benchmark");
  const writes: number[] = [],
    reads: number[] = [];
  for (let i = 0; i < 60; i++) {
    const start = performance.now();
    await p.write(
      { kind: i ? "autosave" : "create", shard: "forest", txId: "save" + i, expectedRev: i },
      raw,
    );
    const middle = performance.now();
    const loaded = page("benchmark").load();
    const end = performance.now();
    assert.equal(loaded.current?.rev, i + 1);
    if (i >= 10) {
      writes.push(middle - start);
      reads.push(end - middle);
    }
  }
  for (const [name, times] of [
    ["write", writes],
    ["cold", reads],
  ] as const) {
    times.sort((a, b) => a - b);
    t.diagnostic(
      "v6 memory " +
        name +
        " bytes=" +
        raw.length +
        " warm=10 n=50 P50=" +
        times[24].toFixed(3) +
        "ms P95=" +
        times[47].toFixed(3) +
        "ms",
    );
  }
});

test("A v6 file cannot credit device rewards, even on a repeated import", async () => {
  const world = page("external");
  const input = JSON.parse(encodeRun(createTestRun(), 17));
  input.state.metaRunProgress = {
    kills: 500,
    consumables: 23,
    bosses: ["beacon_keeper"],
    notes: [],
    unlocks: ["external"],
  };
  const raw = JSON.stringify(input);
  const intent = { kind: "import", shard: "adventure", txId: "file", expectedRev: 0 } as const;
  const result = await world.write(intent, raw);
  assert.equal(result.status, "committed");
  assert.equal(JSON.parse(world.load().raw!).state.metaRunProgress, undefined);
  assert.deepEqual(await world.write(intent, raw), { ...result, replayed: true });
  assert.equal(JSON.parse(codecs.adventure(raw)).state.metaRunProgress.kills, 500);
  assert.equal(JSON.parse(world.exportShard("adventure")).state.metaRunProgress, undefined);
});
