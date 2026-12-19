import assert from "node:assert/strict";
import test from "node:test";
import { EVT, makeEvent } from "@/core/events";
import { loadMeta, saveMeta } from "@/core/meta";
import { collectMetaRunUpdate, metaRunCheckpoint } from "@/core/metaRunProgress";
import { type MetaLock, commitMetaUpdate } from "@/core/metaStorage";
import { encodeRun } from "@/core/runArchive";
import { exportRunSave, importRunSave, loadRun, saveRun } from "@/core/save";
import { createMemoryStorage } from "@/core/storage";
import { META_STORAGE_KEY } from "@/shared/metaUnlocks.js";
import { settleContractEvents } from "@/systems/combat/difficultyContracts";
import { createRun } from "@/core/run";
import { getTestSystems } from "./fixtures/testFactories";

const sys = getTestSystems();
const kill = makeEvent(EVT.enemyDefeated, 0, 0, { enemyId: "beacon_keeper" });
const craft = makeEvent(EVT.craftDone, 0, 0, { recipeId: "cook_ration" });
const seal = makeEvent(EVT.sealCollected, 0, 0, {});
const end = makeEvent(EVT.runEnded, 0, 0, { status: "dead" });
const lock: MetaLock = async (work) => work();
const key = META_STORAGE_KEY;

test("interleaved Adventure and Eternal updates add distinct runs and preserve device history", async () => {
  const storage = createMemoryStorage({
    [key]: JSON.stringify({
      notes: ["ember_dust_note"],
      unlockedHeroes: ["gale_smith"],
      settledRunIds: ["legacy-run"],
      unlocks: ["unlock_summit_beacon"],
      progress: { totalKills: 20, totalConsumablesCrafted: 5, legacyCounter: 8 },
      opaque: "retained",
    }),
  });
  let tail = Promise.resolve<unknown>(undefined);
  const queued: MetaLock = (work) => {
    const next = tail.then(work);
    tail = next;
    return next;
  };
  const a = createRun({ systems: sys, runId: "a" });
  const b = createRun({ systems: sys, runId: "b" });
  const firstA = collectMetaRunUpdate(a, [kill, seal]);
  const firstB = collectMetaRunUpdate(b, [kill, kill, craft]);
  const laterA = collectMetaRunUpdate(a, [kill, craft]);
  const write = (run: typeof firstA) => commitMetaUpdate(storage, queued, { run });

  const all = await Promise.all([
    write(laterA),
    write(firstB),
    commitMetaUpdate(storage, queued, { score: { survivedSec: 42, kills: 7 } }),
    write(firstA),
    write(firstB),
    commitMetaUpdate(storage, queued, { score: { survivedSec: 10, kills: 11 } }),
  ]);
  assert.ok(all.every(({ ok }) => ok));
  const meta = loadMeta(storage);
  assert.equal(meta.progress.totalKills, 24);
  assert.equal(meta.progress.totalConsumablesCrafted, 7);
  assert.deepEqual(meta.progress.defeatedBossIds, ["beacon_keeper"]);
  assert.deepEqual(meta.notes.sort(), ["ember_dust_note", "first_ember_seal"]);
  assert.ok(meta.unlockedHeroes.includes("gale_smith"));
  assert.ok(meta.unlocks.includes("unlock_summit_beacon"));
  assert.deepEqual(meta.settledRunIds, ["legacy-run"]);
  assert.equal(meta.eternalBestSec, 42);
  assert.equal(meta.eternalBestKills, 11);
  const persisted = JSON.parse(storage.getItem(key)!);
  assert.equal(persisted.opaque, "retained");
  assert.equal(persisted.progress.legacyCounter, 8);
});

test("the terminal contract bonus and final counts are applied only once after other runs settle", async () => {
  const storage = createMemoryStorage();
  const a = createRun({
    systems: sys,
    runId: "contract-run",
    difficultyContractIds: ["bitter_cold", "shadow_frenzy"],
  });
  settleContractEvents(a, [kill, kill], sys.data);
  const early = collectMetaRunUpdate(a, [kill, kill]);
  assert.ok((await commitMetaUpdate(storage, lock, { run: early })).ok);
  settleContractEvents(a, [kill, kill, end], sys.data);
  const final = collectMetaRunUpdate(a, [kill, kill, end]);
  assert.ok(final);
  assert.ok((await commitMetaUpdate(storage, lock, { run: final })).ok);
  for (let i = 0; i < 22; i++) {
    const run = collectMetaRunUpdate(createRun({ systems: sys, runId: "other-" + i }), [end]);
    assert.ok((await commitMetaUpdate(storage, lock, { run })).ok);
  }
  const before = storage.getItem(key);
  await commitMetaUpdate(storage, lock, { run: final });
  await commitMetaUpdate(storage, lock, { run: early });
  assert.equal(storage.getItem(key), before);
  assert.equal(loadMeta(storage).progress.totalKills, 6);
});

test("missing locks, competing values and denied writes preserve archives until a safe retry", async () => {
  const storage = createMemoryStorage();
  const a = createRun({ systems: sys, runId: "a" });
  const update = { run: collectMetaRunUpdate(a, [kill]) };
  assert.equal((await commitMetaUpdate(storage, undefined, update)).ok, false);
  assert.equal(storage.getItem(key), null);
  const set = storage.setItem;
  storage.setItem = () => { throw new Error("quota"); };
  assert.equal((await commitMetaUpdate(storage, lock, update)).ok, false);
  assert.equal(storage.getItem(key), null);
  storage.setItem = set;

  const get = storage.getItem;
  let reads = 0;
  const external = JSON.stringify({ schemaVersion: 1, eternalBestSec: 80 });
  storage.getItem = (id) => {
    if (++reads === 2) set(key, external);
    return get(id);
  };
  assert.equal((await commitMetaUpdate(storage, lock, update)).ok, false);
  assert.equal(storage.getItem(key), external);
  storage.getItem = get;
  assert.ok((await commitMetaUpdate(storage, lock, update)).ok);
  assert.equal(loadMeta(storage).progress.totalKills, 1);
  assert.equal(loadMeta(storage).eternalBestSec, 80);
});

test("malformed and future device archives survive attempted writes byte for byte", async () => {
  for (const raw of ["{broken", '{"schemaVersion":2}', '{"schemaVersion":1,"progress":"bad"}']) {
    const storage = createMemoryStorage({ [key]: raw });
    const update = { score: { survivedSec: 100, kills: 10 } };
    assert.equal((await commitMetaUpdate(storage, lock, update)).ok, false);
    assert.equal(storage.getItem(key), raw);
  }
});

test("atomic memory snapshots refuse stale saves and can be saved again after success", () => {
  const storage = createMemoryStorage();
  const newer = loadMeta(storage);
  const stale = loadMeta(storage);
  newer.eternalBestSec = 20;
  assert.ok(saveMeta(storage, newer));
  newer.eternalBestKills = 4;
  assert.ok(saveMeta(storage, newer));
  stale.eternalBestSec = 1;
  assert.equal(saveMeta(storage, stale), false);
  assert.equal(loadMeta(storage).eternalBestSec, 20);
  assert.equal(loadMeta(storage).eternalBestKills, 4);
});

test("native checkpoint retries are idempotent and portable imports only resume a credited cursor", async () => {
  const storage = createMemoryStorage();
  const run = createRun({ systems: sys, runId: "a" });
  const first = collectMetaRunUpdate(run, [kill, craft]);
  assert.ok(saveRun(storage, run, sys).ok);
  assert.equal((await commitMetaUpdate(storage, lock, { run: first })).ok, true);

  const resumed = loadRun(storage, sys).snapshot!;
  assert.equal(metaRunCheckpoint(resumed)?.kills, 1);
  const portable = exportRunSave(storage, sys);
  assert.equal(typeof portable, "string");
  const exported = JSON.parse(portable as string);
  assert.deepEqual(exported.state.metaRunProgress, { kills: 1, consumables: 1 });

  const tampered = JSON.parse(encodeRun(run, 20));
  tampered.state.metaRunProgress = {
    kills: 1000, consumables: 1000, notes: ["beacon_restored"],
  };
  assert.ok(importRunSave(storage, JSON.stringify(tampered), sys).ok);
  const imported = loadRun(storage, sys).snapshot!;
  const next = collectMetaRunUpdate(imported, [kill]);
  assert.ok((await commitMetaUpdate(storage, lock, { run: next })).ok);
  assert.deepEqual(loadMeta(storage).notes, []);
  assert.equal(loadMeta(storage).progress.totalKills, 2);
  assert.equal(loadMeta(storage).progress.totalConsumablesCrafted, 1);

  const other = createMemoryStorage();
  assert.ok(importRunSave(other, portable as string, sys).ok);
  assert.equal(metaRunCheckpoint(loadRun(other, sys).snapshot!), undefined);
  assert.equal(loadMeta(other).progress.totalKills, 0);
});
