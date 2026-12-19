import assert from "node:assert/strict";
import test from "node:test";
import { campReceipt } from "@/adapters/campActions";
import { eastProjection, futureAdapter, observeCanal, readFuture } from "@/adapters/futureAdapter";
import { eastBank } from "@/features/forestEdge/sim/deer";
import { commitDescent, dispatch, type Journal, newWorld, progressOf, restoreJournal } from "@/timeline/events";

const camp = { era: "present", kind: "survivor" } as const;
const past = { era: "past", kind: "hero", heroId: "lin_tinder" } as const;
const deer = { era: "future", kind: "deer" } as const;
const device = { unlockedHeroes: [], metaUnlocks: [] };
const base = { worldId: "bank", zone: "valley", presentDay: 1 } as const;

function withPlan() {
  const away = commitDescent(newWorld(base.worldId), {
    txId: "past", route: { activeForm: camp, targetForm: past },
  }, device);
  const found = dispatch(away, [{
    ...base, commandId: "plan", kind: "past.knowledge_discovered",
    knowledgeId: "sluice", visualEcho: { canal: "damaged" },
  }]);
  return commitDescent(found, {
    txId: "back", route: { activeForm: past, targetForm: camp },
  }, device);
}

function repair(home: Journal) {
  return dispatch(home, [{
    ...base, commandId: "east:canal", kind: "present.landmark_built_or_repaired",
    landmark: "canal", visualEcho: { canal: "restored" },
  }]);
}

function visit(home: Journal, txId: string, look: boolean) {
  const away = commitDescent(home, { txId, route: { activeForm: camp, targetForm: deer } }, device);
  const state = readFuture(futureAdapter.create());
  state.player = { ...eastBank };
  const commands = look ? observeCanal(away, state) : [];
  assert.equal(commands.length, look ? 1 : 0);
  const seen = dispatch(away, commands);
  assert.equal(dispatch(seen, commands), seen);
  return commitDescent(seen, {
    txId: "return:" + txId, route: { activeForm: deer, targetForm: camp },
  }, device);
}

function receipt(world: Journal) {
  return campReceipt({ events: world.events, receipts: progressOf(world).receipts });
}

function reload(world: Journal) {
  const copy = restoreJournal(world.worldId, JSON.parse(JSON.stringify(world.events)));
  assert.deepEqual(progressOf(copy), progressOf(world));
  assert.deepEqual(copy.events, world.events);
  return copy;
}

test("A later repair changes the east bank but cannot rewrite a dry trip receipt", () => {
  const dry = visit(withPlan(), "first", true);
  const original = receipt(dry);
  assert.equal(original?.txId, "return:first");
  assert.equal(original?.observation, true);
  assert.equal(original?.restored, false);
  const fixed = reload(repair(dry));
  assert.equal(eastProjection(fixed, 1).flowing, true);
  assert.deepEqual(receipt(fixed), original);

  const unseen = reload(visit(fixed, "second", false));
  assert.equal(receipt(unseen)?.txId, "return:second");
  assert.equal(receipt(unseen)?.observation, false);
  assert.equal(receipt(unseen)?.restored, true);
  assert.deepEqual(unseen.events.filter(e => e.kind === "future.observe").map(e => e.seq), [5]);
});

test("Two same-day observations retain distinct prefixes and deduplicated identities", () => {
  const first = visit(withPlan(), "dry", true);
  const both = reload(visit(repair(first), "wet", true));
  const observations = both.events.filter(e => e.kind === "future.observe");
  assert.deepEqual(observations.map(e => [e.seq, e.eventId, e.commandId]), [
    [5, "e:5", "observe:dry"], [9, "e:9", "observe:wet"],
  ]);
  // Inspect historical world state only. It does not by itself certify what the player saw.
  const states = observations.map(e => {
    const prefix = restoreJournal(both.worldId, both.events.slice(0, e.seq));
    return eastProjection(prefix, e.presentDay).flowing;
  });
  assert.deepEqual(states, [false, true]);
  assert.equal(receipt(both)?.observation, true);
  assert.equal(receipt(both)?.restored, true);
  const replay = restoreJournal(both.worldId, [...both.events, ...observations]);
  assert.deepEqual(replay.events, both.events);
  assert.deepEqual(progressOf(replay).receipts, progressOf(both).receipts);
});

test("A legacy canal observation without a trip cannot become a later trip receipt", () => {
  const old = dispatch(newWorld(base.worldId), [{
    ...base, kind: "future.observe", commandId: "legacy", landmark: "canal",
  }]);
  const history = reload(old);
  assert.equal(receipt(history), undefined);
  const home = visit(history, "new", false);
  assert.equal(receipt(home)?.observation, false);
  assert.deepEqual(home.events[0], old.events[0]);
});

test("Recovery rejects conflicting, foreign, out-of-order or extended observation records", () => {
  const home = visit(withPlan(), "visit", true);
  const events = JSON.parse(JSON.stringify(home.events));
  const observation = events[4];
  assert.equal(observation.kind, "future.observe");
  for (const [patch, reason] of [
    [{ worldId: "other" }, /wrong world/],
    [{ seq: 6, eventId: "e:6" }, /invalid sequence/],
    [{ parentEventId: "e:99" }, /missing parentEventId/],
    [{ flowing: true }, /unexpected field/],
  ] as const) {
    const records = events.map((e: unknown, i: number) => i === 4 ? { ...observation, ...patch } : e);
    assert.throws(() => restoreJournal(home.worldId, records), reason);
  }
  const conflict = { ...observation, landmark: "grove" };
  assert.throws(() => restoreJournal(home.worldId, [...events, conflict]), /commandId conflict/);
  assert.deepEqual(home.events, events);
  assert.deepEqual(receipt(reload(home)), receipt(home));
});
