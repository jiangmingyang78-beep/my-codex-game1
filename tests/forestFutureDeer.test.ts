import assert from "node:assert/strict";
import test from "node:test";
import { canalObserved, eastProjection, futureAdapter, observeCanal, prepareFuture, readFuture } from "@/adapters/futureAdapter";
import { deerPath, eastBank, eastOpen, herdRoute } from "@/features/forestEdge/sim/deer";
import { advance } from "@/features/forestEdge/sim/ecology";
import { balance, belt, plans } from "@/features/forestEdge/sim/state";
import { passable } from "@/features/forestEdge/sim/terrain";
import { commitDescent, dispatch, newWorld, type Journal } from "@/timeline/events";

const base = newWorld("cedar");
const camp = { era: "present", kind: "survivor" } as const;
const past = { era: "past", kind: "hero", heroId: "lin_tinder" } as const;
const device = { unlockedHeroes: [], metaUnlocks: [] };
const common = { worldId: base.worldId, zone: "valley", presentDay: 1 } as const;
function repaired() {
  const away = commitDescent(base, { txId: "past", route: { activeForm: camp, targetForm: past } }, device);
  const found = dispatch(away, [{ ...common, commandId: "find", kind: "past.knowledge_discovered",
    knowledgeId: "sluice", visualEcho: { canal: "damaged" } }]);
  const home = commitDescent(found, { txId: "back", route: { activeForm: past, targetForm: camp } }, device);
  assert.equal(eastProjection(home, 1).flowing, false);
  return dispatch(home, [{ ...common, commandId: "canal", kind: "present.landmark_built_or_repaired",
    landmark: "canal", visualEcho: { canal: "restored" } }]);
}
const fell = (journal: Journal) => dispatch(journal, [
  { ...common, kind: "present.fell", commandId: "tree", amount: 1 },
]);

function sample(journal: Journal) {
  const state = readFuture(prepareFuture(futureAdapter.create(), journal, 1));
  const predicted = herdRoute(state);
  assert.ok(predicted.length > 0 && predicted.every((cell) => passable(state, cell, true)));
  advance(state, balance.dusk - state.minute, true);
  assert.deepEqual(state.night?.deer, predicted);
  const { flowing, appliedEventSeq } = eastProjection(journal, 1);
  assert.equal(appliedEventSeq, journal.events.length);
  return { flowing, trail: predicted, cuts: state.cuts };
}

test("Only repair changes the bank. Only felling reroutes the herd through the eastern belt", () => {
  const control = sample(base);
  const canal = sample(repaired());
  const clearing = sample(fell(base));
  const both = sample(fell(repaired()));
  assert.equal(control.flowing, false);
  assert.deepEqual(canal, { ...control, flowing: true });
  assert.notDeepEqual(clearing.trail, control.trail);
  assert.equal(clearing.flowing, false);
  assert.deepEqual(clearing.cuts.flatMap((v, i) => v ? [i] : []), plans.side.cuts);
  assert.ok(clearing.trail.some(p => p.x === 22 && p.y === 9));
  assert.deepEqual(both, { ...clearing, flowing: true });
});

test("Local dawn, repeated descents and reload cannot mature the east opening", () => {
  const journal = fell(base);
  let raw = prepareFuture(futureAdapter.create(), journal, 1);
  const cuts = readFuture(raw).cuts;
  for (let i = 0; i < 8; i++) {
    const state = readFuture(raw);
    assert.ok(deerPath(state, eastBank)?.length);
    advance(state, balance.dusk - state.minute, true);
    advance(state, balance.dayEnd - state.minute, true);
    assert.equal(state.day, i + 2);
    assert.deepEqual(state.cuts, cuts);
    raw = JSON.stringify(state);
    assert.equal(prepareFuture(raw, journal, 1), raw);
  }
  const deer = readFuture(raw);
  deer.player = belt[plans.side.cuts[0]];
  const after = readFuture(prepareFuture(JSON.stringify(deer), journal, 2));
  assert.equal(eastOpen(after), false);
  assert.ok(passable(after, after.player, true));
  assert.equal(after.day, deer.day);
});

test("Late felling interrupts an already active patrol without a new dawn", () => {
  const state = readFuture(futureAdapter.create());
  advance(state, balance.dusk - state.minute, true);
  const late = dispatch(base, [{ ...common, presentDay: 40, kind: "present.fell", commandId: "late", amount: 2 }]);
  const next = readFuture(prepareFuture(JSON.stringify(state), late, 40));
  assert.notDeepEqual(next.night?.deer, state.night?.deer);
  assert.equal(next.minute, state.minute);
  assert.equal(eastProjection(late, 41).open, true);
  assert.equal(eastProjection(late, 42).open, false);
});


test("Observation is bound to the current trip and survives repeated clicks", () => {
  const future = { era: "future", kind: "deer" } as const;
  const away = commitDescent(base, { txId: "future", route: { activeForm: camp, targetForm: future } }, device);
  const state = readFuture(futureAdapter.create());
  assert.equal(canalObserved(away), false);
  assert.deepEqual(observeCanal(away, state), []);
  state.player = { ...eastBank };
  const command = observeCanal(away, state);
  assert.equal(command[0].kind, "future.observe");
  assert.equal(command[0].landmark, "canal");
  const seen = dispatch(away, [...command, ...command]);
  assert.equal(seen.events.length, away.events.length + 1);
  assert.deepEqual(observeCanal(seen, state), []);
  assert.equal(canalObserved(seen), true);
  const home = commitDescent(seen, { txId: "return", route: { activeForm: future, targetForm: camp } }, device);
  assert.equal(canalObserved(home), false);
  const next = commitDescent(home, { txId: "again", route: { activeForm: camp, targetForm: future } }, device);
  assert.equal(canalObserved(next), false);
  assert.equal(observeCanal(next, state).length, 1);
  assert.deepEqual(sample(seen), sample(away));
});

test("Camp days fully restore the original herd trail without draining the canal", () => {
  const journal = dispatch(fell(repaired()), [
    { ...common, kind: "present.fell", commandId: "second", amount: 1 },
  ]);
  const pristine = readFuture(futureAdapter.create());
  const first = prepareFuture(JSON.stringify(pristine), journal, 1);
  const second = prepareFuture(first, journal, 2);
  assert.ok(eastOpen(readFuture(second)));
  assert.notDeepEqual(herdRoute(readFuture(second)), herdRoute(pristine));
  const third = prepareFuture(second, journal, 3);
  const restored = readFuture(third);
  assert.deepEqual(restored.cuts, pristine.cuts);
  assert.deepEqual(restored.saplings, pristine.saplings);
  assert.deepEqual(herdRoute(restored), herdRoute(pristine));
  assert.equal(eastProjection(journal, 3).flowing, true);
  assert.equal(prepareFuture(third, journal, 4), third);
});
