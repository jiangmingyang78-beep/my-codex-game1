import assert from "node:assert/strict";
import test from "node:test";
import { campReceipt } from "@/adapters/campActions";
import { eastProjection, futureAdapter, observeCanal, readFuture } from "@/adapters/futureAdapter";
import { eastBank } from "@/features/forestEdge/sim/deer";
import { traceGraph } from "@/timeline/projections/traceGraph";
import { commitDescent, dispatch, type Journal, newWorld, progressOf, restoreJournal } from "@/timeline/events";

const camp = { era: "present", kind: "survivor" } as const;
const past = { era: "past", kind: "hero", heroId: "lin_tinder" } as const;
const deer = { era: "future", kind: "deer" } as const;
const device = { unlockedHeroes: [], metaUnlocks: [] };
const base = { worldId: "bank", zone: "valley", presentDay: 1 } as const;

// Minimal journal fixture. The fixed sequences below omit the dais and automatic relic settlement.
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
  if (look) {
    assert.deepEqual(commands, [{
      kind: "future.observe", landmark: "canal", zone: "valley",
      worldId: home.worldId, commandId: "observe:" + txId, presentDay: 1,
    }]);
  }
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

test("Trace graph keeps four camp snapshots neutral and binds water to the observed trip", () => {
  const start = newWorld(base.worldId);
  const plans = withPlan();
  const fixed = repair(plans);
  const seen = visit(fixed, "east", true);
  const felled = dispatch(start, [{ ...base, commandId: "tree", kind: "present.fell", amount: 1 }]);
  const dry = visit(plans, "dry", true);
  const felledTrip = visit(felled, "felled", true);
  const cases = [
    [felledTrip, ["未发现", "已记录", "已记录"]],
    [start, ["未发现", "未发现", "未发现"]],
    [plans, ["已记录", "传闻", "未发现"]],
    [fixed, ["已记录", "已记录", "传闻"]],
    [seen, ["已记录", "已记录", "已记录"]],
    [felled, ["未发现", "已记录", "未发现"]],
    [visit(fixed, "away", false), ["已记录", "已记录", "传闻"]],
    [repair(dry), ["已记录", "已记录", "已记录"]],
  ] as const;
  for (const [world, expected] of cases) {
    const snapshot = JSON.stringify(world.events);
    const nodes = traceGraph(world);
    assert.deepEqual(nodes.map(n => n.label.zh), expected);
    assert.deepEqual(traceGraph(reload(world)), nodes);
    assert.equal(JSON.stringify(world.events), snapshot);
    assert.doesNotMatch(JSON.stringify(nodes),
      /\b(good|bad|right|wrong|correct|incorrect|pollution|save|rescue|because|therefore|should)\b|好|坏|正确|错误|污染|拯救|因此|所以|应该/i);
  }
  assert.match(traceGraph(seen)[2].notes[1].en, /flowing/);
  assert.match(traceGraph(repair(dry))[2].notes[1].en, /dry/);
  assert.match(traceGraph(felled)[1].notes[0].en, /tree cutting/);
  const [, campNode, bankNode] = traceGraph(felledTrip);
  assert.deepEqual(campNode.notes, traceGraph(felled)[1].notes);
  assert.deepEqual(bankNode, traceGraph(dry)[2]);
  assert.deepEqual(traceGraph(reload(repair(dry)))[2], bankNode);
  for (const node of [bankNode, traceGraph(seen)[2]]) {
    assert.deepEqual(node.label, { en: "Recorded", zh: "已记录" });
    assert.match(node.notes[1].en, /reconstructed from records/);
    assert.match(node.notes[1].zh, /按当时记录推算/);
  }
  for (const change of [{ zone: "ridge" }, { commandId: "observe:other" }]) {
    const altered = seen.events.map(e => e.kind === "future.observe" ? { ...e, ...change } : e);
    assert.equal(traceGraph(restoreJournal(seen.worldId, altered))[2].status, "rumor");
  }
});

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

test("Day-three observation requires the bank and preserves the trip identity through replay", () => {
  const home = dispatch(newWorld("marsh"), [{
    worldId: "marsh", zone: "valley", presentDay: 3, kind: "present.day", commandId: "camp.day.3",
  }]);
  const away = commitDescent(home, {
    txId: "crossing", route: { activeForm: camp, targetForm: deer },
  }, device);
  // Independent current-format fixture. Proximity is checked at input and absent from the record.
  const expected = {
    kind: "future.observe", landmark: "canal", zone: "valley", worldId: "marsh",
    commandId: "observe:crossing", presentDay: 3, seq: 3, eventId: "e:3",
  };
  const restored = restoreJournal("marsh", [...away.events, expected]);
  const state = readFuture(futureAdapter.create());
  assert.deepEqual(observeCanal(away, state), []);
  state.player = { ...eastBank };
  const current = dispatch(away, observeCanal(away, state));
  assert.deepEqual(current.events.at(-1), expected);
  assert.deepEqual(reload(current).events, restored.events);

  const back = { txId: "home", route: { activeForm: deer, targetForm: camp } };
  const previous = receipt(commitDescent(restored, back, device));
  assert.equal(previous?.txId, "home");
  assert.equal(previous?.restored, false);
  assert.equal(previous?.observation, true);
  assert.deepEqual(receipt(commitDescent(current, back, device)), previous);
});

test("A synthetic canal observation without a trip cannot become a later trip receipt", () => {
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
  const plan = withPlan();
  checkRecovery(visit(plan, "visit", true));
  checkRecovery(visit(visit(plan, "earlier", true), "visit", true));
});

function checkRecovery(home: Journal) {
  const events: Journal["events"] = JSON.parse(JSON.stringify(home.events));
  const matches = events.filter(e => e.kind === "future.observe" && e.commandId === "observe:visit");
  assert.equal(matches.length, 1);
  const [observation] = matches;
  assert.ok(observation);
  const gap = observation.seq + 1;
  assert.equal(observation.kind, "future.observe");
  for (const [patch, reason] of [
    [{ worldId: "other" }, /wrong world/],
    [{ seq: gap, eventId: "e:" + gap }, /invalid sequence/],
    [{ parentEventId: "e:99" }, /missing parentEventId/],
    [{ flowing: true }, /unexpected field/],
  ] as const) {
    const records = events.map(e => e === observation ? { ...observation, ...patch } : e);
    assert.throws(() => restoreJournal(home.worldId, records), reason);
  }
  const conflict = { ...observation, landmark: "grove" };
  assert.throws(() => restoreJournal(home.worldId, [...events, conflict]), /commandId conflict/);
  assert.deepEqual(home.events, events);
  assert.deepEqual(receipt(reload(home)), receipt(home));
}
