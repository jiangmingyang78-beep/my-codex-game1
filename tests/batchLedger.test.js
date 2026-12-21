import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import { canonicalBatchDigest } from "@/adapters/storage/ledger";
import { manifest, namespace, pack, pointerFor } from "@/adapters/storage/manifest";
import { openWorld } from "@/adapters/storage/world";
import { saveChecksum } from "@/core/rleSaveCodec";
import { dispatch, newWorld } from "@/timeline/events";

const worldId = "ledger";
const env = "test";
const scope = namespace(worldId, env);
const key = scope + ":manifest";
const identity = x => x;
const command = { worldId, kind: "present.fell", zone: "valley", amount: 1, presentDay: 1, commandId: "cut" };
const day = { worldId, kind: "present.day", zone: "valley", presentDay: 2, commandId: "day" };
const first = { kind: "create", txId: "new", expectedRev: 0, shard: "survival", commands: [command] };
const next = { kind: "autosave", txId: "next", expectedRev: 1, shard: "survival", commands: [command, day] };
const hash = text => createHash("sha256").update(text).digest("hex");
function fixture() {
  const disk = new Map();
  let failure = "";
  const storage = {
    getItem: k => disk.get(k) ?? null,
    setItem(k, value) {
      if (failure && k.endsWith(failure)) throw new Error("quota");
      disk.set(k, value);
    },
    removeItem: k => disk.delete(k),
  };
  const page = () => openWorld({
    worldId, env, storage: { ...storage },
    device: { unlockedHeroes: [], metaUnlocks: [] },
    codecs: { survival: identity, adventure: identity, forest: identity },
    exclusive: async f => f(() => {}), freeze: () => () => {},
  });
  function legacy() {
    const journal = dispatch(newWorld(worldId), first.commands);
    const pointer = pointerFor(null, "survival", 1, "old");
    const digest = saveChecksum(["create", "survival", first.commands, undefined, pointer.checksum]);
    const data = manifest(scope, 1, "survival", { survival: pointer, adventure: null, forest: null },
      journal, [{ txId: "new", digest, rev: 1 }]);
    disk.set(scope + ":survival:A", "old");
    disk.set(key, pack(key, data));
    return data;
  }
  return { page, disk, legacy, fail: point => { failure = point; } };
}

test("S-05 equal commands in a different property order retry without a new publication", async () => {
  const { page, disk } = fixture();
  await page().write(first, "old");
  await page().write(next, "new");
  const snapshot = new Map(disk);
  const reorder = obj => Object.fromEntries(Object.entries(obj).reverse());
  const again = reorder({ ...next, commands: next.commands.map(reorder) });
  const digest = canonicalBatchDigest(again, saveChecksum("new"));
  const tx = page().load().current.transactions.at(-1);
  assert.equal(tx.digest, digest);
  assert.equal(digest, hash(tx.batch));
  assert.equal((await page().write(again, "new")).replayed, true);
  for (const commands of [[day], [day, command], [command, day, day], [{ ...command, amount: 2 }, day]])
    await assert.rejects(page().write({ ...again, commands }, "new"), /txId conflict/);
  await assert.rejects(page().write(again, "changed"), /txId conflict/);
  assert.deepEqual(disk, snapshot);
  assert.equal(tx.end, 2); // Two delivered commands, only one new event.
});

test("legacy load and failed cutover leave the source byte-identical and readable", async () => {
  const f = fixture();
  const old = f.legacy();
  const snapshot = new Map(f.disk);
  const loaded = f.page().load();
  assert.equal(loaded.integrity, "legacy-unverified");
  assert.deepEqual(loaded.current, old);
  assert.deepEqual(f.disk, snapshot);
  for (const point of [":survival:B", ":pending", ":manifest"]) {
    f.fail(point);
    await assert.rejects(f.page().write(next, "new"), /quota/);
    for (const [k, value] of snapshot) assert.equal(f.disk.get(k), value);
    assert.deepEqual(f.page().load().current, old);
    assert.equal(f.page().load().raw, "old");
  }
  f.fail("");
  await f.page().write(next, "new");
  const mixed = f.page().load().current;
  assert.deepEqual(mixed.ledger, { schemaVersion: 1, chainStartRev: 2, legacyCursor: 1, prefix: "legacy-unverified" });
  assert.deepEqual(mixed.transactions[0], old.transactions[0]);
  assert.equal((await f.page().write(first, "old")).replayed, true);
  assert.equal((await f.page().write(next, "new")).replayed, true);
  assert.equal(mixed.transactions[1].end, 2);
});

test("re-sealed outer envelopes cannot hide a stale batch, link, boundary or uncovered tail", async () => {
  const { disk, page } = fixture();
  await page().write(first, "old");
  await page().write(next, "new");
  await page().write({ ...next, txId: "empty", expectedRev: 2, commands: [] }, "overwrite");
  const data = JSON.parse(disk.get(key)).data;
  assert.deepEqual(data.transactions.map(tx => tx.end), [1, 2, 2]);
  assert.equal(JSON.parse(data.transactions[0].batch).at(-1), saveChecksum("old"));
  for (const change of [
    m => m.transactions[0].batch += " ",
    m => m.transactions[1].hash = m.transactions[0].hash,
    m => m.transactions[1].end = 1,
    m => m.transactions.splice(1, 1),
    m => m.ledger.chainStartRev++,
    m => m.ledger.schemaVersion++,
    m => delete m.ledger,
    m => m.events[0].amount++,
    m => m.events.push({ ...day, commandId: "extra", eventId: "e:3", seq: 3 }),
  ]) {
    const damaged = structuredClone(data);
    change(damaged);
    const bytes = pack(key, damaged);
    disk.set(key, bytes);
    assert.throws(() => page().load(), /chain|unexpected field/);
    assert.equal(disk.get(key), bytes);
  }
});
