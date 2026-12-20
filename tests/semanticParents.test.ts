import assert from "node:assert/strict";
import test from "node:test";
import { eastProjection } from "@/adapters/futureAdapter";
import { dispatch, progressOf, restoreJournal, type Journal } from "@/timeline/events";
import { futureEcology, initialEcology } from "@/timeline/projections/futureEcology";
import { knowledgeGraph } from "@/timeline/projections/knowledgeGraph";
import { visualEchoes } from "@/timeline/projections/visualEchoes";
import type { Command, Route } from "@/timeline/types";

const worldId = "parents";
const day = { worldId, presentDay: 1 };
const valley = { ...day, zone: "valley" } as const;
const camp = { era: "present", kind: "survivor" } as const;
const lin = { era: "past", kind: "hero", heroId: "lin_tinder" } as const;
const gale = { ...lin, heroId: "gale_smith" } as const;
const deer = { era: "future", kind: "deer" } as const;
function travel(txId: string, route: Route) {
  return { ...day, kind: route.activeForm.era + ".descent", commandId: txId, request: { txId, route } };
}
const past = travel("cellar", { activeForm: camp, targetForm: lin });
const back = travel("back", { activeForm: lin, targetForm: camp });
const future = travel("east", { activeForm: camp, targetForm: deer });
const home = travel("home", { activeForm: deer, targetForm: camp });
const clock = { ...valley, kind: "present.day", commandId: "clock" } as const;
const plans = { ...valley, kind: "past.knowledge_discovered", commandId: "plans",
  knowledgeId: "sluice", visualEcho: { canal: "damaged" } } as const;
const canal = { ...valley, kind: "present.landmark_built_or_repaired", commandId: "build",
  landmark: "canal", visualEcho: { canal: "restored" } } as const;
const look = { ...valley, kind: "future.observe", commandId: "observe:east", landmark: "canal" } as const;
const cut = { ...valley, kind: "present.fell", commandId: "cut", amount: 2 } as const;
const old = { ...valley, kind: "past.repair", commandId: "old", landmark: "canal" } as const;

function event(entry: object, seq: number) {
  return { ...entry, seq, eventId: "e:" + seq };
}
function history(...entries: object[]) {
  return restoreJournal(worldId, entries.map((entry, i) => event(entry, i + 1)));
}
function snapshot(j: Journal) {
  return {
    events: j.events, progress: progressOf(j), echoes: visualEchoes(j),
    knowledge: knowledgeGraph(j, { water: true, seeds: true }),
    ecology: futureEcology(initialEcology(worldId), j, j.events.at(-1)?.presentDay ?? 1),
  };
}

// Stage an independent, projection-changing action before each bad tail.
function reject(j: Journal, bad: Command, reason = /invalid parentEventId/) {
  const before = structuredClone(snapshot(j));
  const seq = j.events.length + 1;
  const first = { ...cut, commandId: "prefix" };
  const input = [...j.events, event(first, seq), event(bad, seq + 1)];
  const raw = structuredClone(input);
  assert.throws(() => dispatch(j, [first, bad]), reason);
  assert.throws(() => restoreJournal(worldId, input), reason);
  assert.deepEqual(input, raw);
  assert.deepEqual(snapshot(j), before);
  assert.deepEqual(dispatch(j, [first]).events.at(-1), event(first, seq));
}

test("F0-E discovery follows the open past visit, even across intervening events", () => {
  const away = history(clock, past);
  const found = { ...plans, parentEventId: "e:2" };
  const j = dispatch(away, [cut, found]);
  assert.deepEqual(j.events.at(-1), event(found, 4));
  const returned = history(clock, past, cut, found, back);
  assert.equal(dispatch(returned, [found]), returned);
  reject(away, { ...plans, parentEventId: "e:1" });
  reject(history(future, home, past), { ...plans, parentEventId: "e:1" });
  for (const targetForm of [lin, gale]) {
    const next = travel("again", { activeForm: camp, targetForm });
    const second = history(past, back, next);
    reject(second, { ...plans, parentEventId: "e:1" });
    const current = { ...plans, parentEventId: "e:3" };
    assert.deepEqual(dispatch(second, [current]).events.at(-1), event(current, 4));
  }
});

test("F0-E canal repair can cite older plans but no substitute, even with plans in the journal", () => {
  const base = history(past, plans, back, old);
  const linked = { ...canal, presentDay: 10, parentEventId: "e:2" };
  const j = dispatch(base, [linked]);
  assert.deepEqual(j.events.at(-1), event(linked, 5));
  assert.deepEqual(history(past, plans, back, old, linked).events, j.events);
  for (const parentEventId of ["e:1", "e:3", "e:4"]) reject(base, { ...linked, parentEventId });
  assert.throws(() => dispatch(history(old), [canal]), /missing blueprint/);
});

test("F0-E the east-bank command must match departure ID, day, zone and landmark independently", () => {
  const away = history(past, plans, back, future);
  const linked = { ...look, parentEventId: "e:4" };
  for (const bad of [
    { ...linked, commandId: "observe:east2" },
    { ...linked, commandId: "observe:" },
    { ...linked, presentDay: 2 },
    { ...linked, zone: "ridge" },
    { ...linked, landmark: "grove" },
  ] satisfies Command[]) reject(away, bad);
  for (const parentEventId of ["e:1", "e:2", "e:3"]) reject(away, { ...linked, parentEventId });
  reject(history(past), { ...look, commandId: "generic", parentEventId: "e:1" });
});

test("F0-E a closed or superseded trip cannot parent a first observation", () => {
  const second = travel("east2", { activeForm: camp, targetForm: deer });
  const first = { ...look, parentEventId: "e:1" };
  reject(history(future, home), first);
  const away = history(future, home, second);
  reject(away, first);
  reject(away, { ...first, parentEventId: "e:3" });
  const current = { ...look, commandId: "observe:east2", parentEventId: "e:3" };
  assert.deepEqual(dispatch(away, [current]).events.at(-1), event(current, 4));
});

test("F0-E linked observations replay after return, generic IDs retain their own payload scope", () => {
  const linked = { ...look, parentEventId: "e:1" };
  const j = history(future, cut, linked, home);
  assert.equal(dispatch(j, [{ ...linked, timestamp: 7 }]), j);
  const later = history(future, cut, linked, home, travel("again", { activeForm: camp, targetForm: deer }));
  assert.equal(dispatch(later, [linked]), later);
  const replay = restoreJournal(worldId, [...j.events, event(linked, 3)]);
  assert.deepEqual(snapshot(replay), snapshot(j));
  const generic = { ...linked, commandId: "watch", presentDay: 2, zone: "ridge", landmark: "grove" } as const;
  assert.deepEqual(dispatch(history(future), [generic]).events.at(-1), event(generic, 2));
  const unlinked = { ...look, zone: "ridge" } as const;
  assert.deepEqual(history(unlinked).events, [event(unlinked, 1)]);
});

test("F0-E all five independent action families reject even a resolvable parent", () => {
  for (const action of [
    old, cut, { ...cut, kind: "present.replant" },
    { ...valley, kind: "present.dais_repaired", commandId: "dais" }, clock,
  ] satisfies Command[]) {
    const j = history({ ...clock, commandId: "before" });
    assert.deepEqual(dispatch(j, [action]).events.at(-1), event(action, 2));
    reject(j, { ...action, parentEventId: "e:1" });
    reject(j, { ...action, parentEventId: "e:2" });
    reject(history(past, plans, back), { ...action, parentEventId: "e:2" });
    if (action.kind !== "present.day" && action.kind !== "present.dais_repaired") {
      reject(history(future), { ...action, parentEventId: "e:1" });
    }
  }
});

test("F0-E parent resolution never crosses worlds or sees a future batch entry", () => {
  const away = history(future);
  reject(away, { ...look, parentEventId: "e:1", worldId: "foreign" }, /wrong world/);
  reject(away, { ...look, parentEventId: "e:3" }, /missing parentEventId/);
  assert.throws(() => history(future, { ...look, parentEventId: "e:3" }, home), /missing parentEventId/);
});

test("F0-E travel in each era and slot expansion reject the parent field", () => {
  const expand = { ...day, kind: "present.expand", commandId: "plus", capacity: 2 };
  for (const [before, action] of [
    [[clock], future], [[past], back], [[future], home], [[clock], expand],
  ] as const) {
    assert.equal(history(...before, action).events.length, 2);
    assert.throws(() => history(...before, { ...action, parentEventId: "e:1" }), /unexpected field/);
  }
});

// Reuse e:5 after return. The day and zone alternatives are legal on their own.
const replayEvents = (first: Command) =>
  [past, plans, back, future, first, home].map((entry, i) => event(entry, i + 1));
const linked = { ...look, parentEventId: "e:4" };
const replayConflicts = [
  [look, linked],
  [linked, { ...look, parentEventId: "e:2" }],
  [linked, look],
  [look, { ...look, zone: "ridge" }],
  [look, { ...look, presentDay: 2 }],
  [linked, { ...linked, zone: "ridge" }],
  [linked, { ...linked, presentDay: 2 }],
] as const;

test("F0-E dispatch rejects parent, zone or day conflicts after a valid command", () => {
  for (const [first, changed] of replayConflicts) {
    const events = replayEvents(first);
    const original = restoreJournal(worldId, events);
    const progress = structuredClone(progressOf(original));
    const view = eastProjection(original, 1);
    assert.equal(dispatch(original, [{ ...first, timestamp: 42 }]), original);
    assert.throws(() => dispatch(original, [cut, changed]), /commandId conflict/);
    assert.deepEqual(original.events, events);
    assert.deepEqual(progressOf(original), progress);
    assert.deepEqual(eastProjection(original, 1), view);
    assert.deepEqual(dispatch(original, [cut]).events.at(-1), { ...cut, seq: 7, eventId: "e:7" });
  }
});

test("F0-E restore compares parent, zone and day on replay of the same event identity", () => {
  for (const [first, changed] of replayConflicts) {
    const events = replayEvents(first);
    const same = { ...first, seq: 5, eventId: "e:5", timestamp: 42 };
    const conflict = { ...changed, seq: 5, eventId: "e:5" };
    const replay = restoreJournal(worldId, [...events, same]);
    assert.deepEqual(replay.events, events);
    assert.equal(progressOf(replay).receipts.length, 4);
    assert.throws(() => restoreJournal(worldId, [...events, conflict]), /commandId conflict/);
  }
});
