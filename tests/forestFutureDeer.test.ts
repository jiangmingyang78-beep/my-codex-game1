import assert from "node:assert/strict";
import test from "node:test";
import { canalObserved, eastProjection, futureAdapter, observeCanal, prepareFuture, readFuture } from "@/adapters/futureAdapter";
import { deerPath, eastBank, eastOpen, herdRoute } from "@/features/forestEdge/sim/deer";
import { advance } from "@/features/forestEdge/sim/ecology";
import { balance, belt, plans } from "@/features/forestEdge/sim/state";
import { passable } from "@/features/forestEdge/sim/terrain";
import { commitDescent, dispatch, newWorld, progressOf, restoreJournal, type Journal } from "@/timeline/events";
import { knowledgeGraph } from "@/timeline/projections/knowledgeGraph";
import { visualEchoes } from "@/timeline/projections/visualEchoes";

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

// Fixed animal tracks from the entrance through the meadow or the eastern gap.
// Pin every tile independently of the pathfinder and of the logging plan data.
const meadow = [
  "5,7 6,7 6,8 6,9 6,10 6,11",
  "7,11 8,11 9,11 10,11 11,11 12,11 13,11 14,11",
  "14,12 14,13 14,14 14,15 14,16 14,17 14,18",
  "13,18 12,18 11,18 10,18 9,18 8,18 7,18 6,18",
  "6,17 6,16 6,15 6,14 6,13 6,12 6,11 6,10 6,9 6,8 5,8 5,7",
].join(" ");
const garden = [
  "5,7 6,7 7,7 8,7 9,7 10,7 11,7 12,7 13,7 13,6",
  "13,7 14,7 15,7 15,8 16,8 17,8 18,8 19,8 20,8 21,8 22,8 22,9",
  "22,10 22,11 22,12 22,13 22,14 22,15 21,15 20,15",
  "19,15 18,15 17,15 16,15 15,15 14,15 13,15 12,15 11,15 10,15 9,15 8,15 7,15 6,15",
  "6,14 6,13 6,12 6,11 6,10 6,9 6,8 5,8 5,7",
].join(" ");
const repairEvents = [
  [1, "e:1", "past", "present.descent"],
  [2, "e:2", "find", "past.knowledge_discovered"],
  [3, "e:3", "back", "past.descent"],
  [4, "e:4", "canal", "present.landmark_built_or_repaired"],
];
const trips = [
  { request: { txId: "past", route: { activeForm: camp, targetForm: past } } },
  { request: { txId: "back", route: { activeForm: past, targetForm: camp } } },
];
const sluice = { history: ["e:2", "e:4"], available: false, blueprint: "sluice", completedBy: "e:2" };
const unknownCanal = { history: [], available: true };

for (const scenario of [
  { name: "untouched", create: () => base, events: [], receipts: [], knowledge: unknownCanal, echoes: {},
    appliedEventSeq: 0, flowing: false, open: false, cuts: [], track: meadow },
  { name: "repair only", create: repaired, events: repairEvents, receipts: trips, knowledge: sluice,
    echoes: { canal: "restored" }, appliedEventSeq: 4, flowing: true, open: false, cuts: [], track: meadow },
  { name: "felling only", create: () => fell(base), events: [[1, "e:1", "tree", "present.fell"]],
    receipts: [], knowledge: unknownCanal, echoes: { grove: "damaged" },
    appliedEventSeq: 1, flowing: false, open: true, cuts: [4, 5, 8, 9], track: garden },
  { name: "repair and felling", create: () => fell(repaired()),
    events: [...repairEvents, [5, "e:5", "tree", "present.fell"]], receipts: trips, knowledge: sluice,
    echoes: { canal: "restored", grove: "damaged" },
    appliedEventSeq: 5, flowing: true, open: true, cuts: [4, 5, 8, 9], track: garden },
]) {
  test("Day one before and after journal recovery: " + scenario.name, () => {
    const original = scenario.create();
    const saved = JSON.parse(JSON.stringify(original.events));
    const restored = restoreJournal("cedar", [...saved, ...saved], device);
    for (const journal of [original, restored]) {
      assert.deepEqual(journal.events.map(e => [e.seq, e.eventId, e.commandId, e.kind]), scenario.events);
      assert.deepEqual(progressOf(journal).receipts, scenario.receipts);
      assert.deepEqual(progressOf(journal).activeForm, camp);
      assert.deepEqual(knowledgeGraph(journal, { water: true, seeds: false })[0], {
        worldId: "cedar", landmark: "canal", ...scenario.knowledge,
      });
      assert.deepEqual(visualEchoes(journal), scenario.echoes);
      const { appliedEventSeq, flowing, open } = scenario;
      assert.deepEqual(eastProjection(journal, 1), { presentDay: 1, appliedEventSeq, flowing, open });
      const state = readFuture(prepareFuture(futureAdapter.create(), journal, 1));
      assert.equal(eastOpen(state), open);
      assert.deepEqual(state.cuts.flatMap((v, i) => v ? [i] : []), scenario.cuts);
      const tile = ({ x, y }: { x: number; y: number }) => x + "," + y;
      assert.equal(herdRoute(state).map(tile).join(" "), scenario.track);
      advance(state, balance.dusk - state.minute, true);
      assert.equal(state.night?.deer.map(tile).join(" "), scenario.track);
    }
  });
}
