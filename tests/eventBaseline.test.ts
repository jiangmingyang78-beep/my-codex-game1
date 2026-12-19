import assert from "node:assert/strict";
import test from "node:test";
import { campReceipt } from "@/adapters/campActions";
import { eastProjection, futureAdapter, prepareFuture, readFuture } from "@/adapters/futureAdapter";
import { openWorld } from "@/adapters/storage/world";
import type { Intent } from "@/adapters/storage/manifest";
import { herdRoute } from "@/features/forestEdge/sim/deer";
import { commitDescent, dispatch, progressOf, restoreJournal, type Journal } from "@/timeline/events";
import { futureEcology, initialEcology } from "@/timeline/projections/futureEcology";
import { visualEchoes } from "@/timeline/projections/visualEchoes";
import type { Command, Descent } from "@/timeline/types";

const worldId = "fork";
const day = { worldId, presentDay: 1 };
const valley = { ...day, zone: "valley" } as const;
const camp = { era: "present", kind: "survivor" } as const;
const past = { era: "past", kind: "hero", heroId: "lin_tinder" } as const;
const deer = { era: "future", kind: "deer" } as const;
const device = { unlockedHeroes: [], metaUnlocks: [] };
const outbound = { txId: "out", route: { activeForm: camp, targetForm: past } };
const back = { txId: "back", route: { activeForm: past, targetForm: camp } };
const east = { txId: "east", route: { activeForm: camp, targetForm: deer } };
const home = { txId: "home", route: { activeForm: deer, targetForm: camp } };
const plans = { ...valley, kind: "past.knowledge_discovered", commandId: "past.lin_old_cellar.sluice",
  knowledgeId: "sluice", visualEcho: { canal: "damaged" } } as const;
const repair = { ...valley, kind: "present.landmark_built_or_repaired", commandId: "east:canal",
  landmark: "canal", visualEcho: { canal: "restored" } } as const;
const fell = { ...valley, kind: "present.fell", commandId: "tree", amount: 1 } as const;
const look = { ...valley, kind: "future.observe", commandId: "observe:east", landmark: "canal" } as const;
const travel = (kind: string, request: Descent) => ({ ...day, kind, commandId: request.txId, request });
const prefix = [travel("present.descent", outbound), plans, travel("past.descent", back)];
const depart = travel("present.descent", east);
const arrive = travel("future.descent", home);
function stream(entries: readonly object[]) {
  return entries.map((entry, i) => ({ ...entry, seq: i + 1, eventId: "e:" + (i + 1) }));
}
function card(j: Journal) {
  return campReceipt({ events: j.events, receipts: progressOf(j).receipts });
}

// Exercise publication, confirmation and cold reads. Shard bodies are opaque test strings.
async function publish(actions: Command[], observations: Command[]) {
  const disk = new Map<string, string>();
  const identity = (raw: string) => raw;
  const page = () => openWorld({
    worldId, device, env: "release",
    codecs: { survival: identity, adventure: identity, forest: identity },
    exclusive: async (work) => work(() => {}),
    freeze: () => () => {},
    storage: {
      getItem: key => disk.get(key) ?? null,
      setItem: (key, value) => { disk.set(key, value); },
      removeItem: key => { disk.delete(key); },
    },
  });
  await page().write({ kind: "create", shard: "survival", txId: "start", expectedRev: 0 }, "start");
  async function move(expectedRev: number, shard: Intent["shard"], descent: Descent, commands: Command[]) {
    const { txId } = descent;
    const intent = { kind: "transfer", expectedRev, txId, shard, descent, commands } as const;
    const staged = await page().write(intent, txId);
    assert.equal(staged.status, "staged");
    const view = page().target(txId, staged.ticket, expectedRev);
    assert.equal(view.status, "preview");
    await view.confirm(true);
    return intent;
  }
  await move(1, "adventure", outbound, []);
  await move(2, "survival", back, [plans]);
  const first = await move(3, "forest", east, actions);
  await move(4, "survival", home, observations);
  const saved = page().load();
  assert.equal(saved.current?.version, 6);
  assert.equal(saved.raw, "home");
  const retry = await page().write(first, "east");
  assert.equal(retry.status, "committed");
  assert.equal(retry.replayed, true);
  assert.deepEqual(retry.receipt, { request: east });
  assert.deepEqual(page().load().current, saved.current);
  return saved.journal;
}

for (const [name, actions, flowing, open, cover, traces] of [
  ["control", [], false, false, 50, 0],
  ["canal", [repair], true, false, 50, 0],
  ["logging", [fell], false, true, 49, 1],
  ["both", [repair, fell], true, true, 49, 1],
] as const) {
  test("F0-D v6 golden " + name, async () => {
    const j = await publish([...actions], [look]);
    const expected = stream([...prefix, ...actions, depart, look, arrive]);
    assert.deepEqual(j.events, expected);
    assert.deepEqual(progressOf(j).receipts, [outbound, back, east, home].map(request => ({ request })));
    assert.equal(commitDescent(j, east, device), j);
    assert.equal(dispatch(j, [...actions, look]), j);
    const replay = restoreJournal(worldId, [...expected, ...expected]);
    assert.deepEqual(replay.events, expected);
    assert.deepEqual(progressOf(replay), progressOf(j));
    for (const history of [j, replay]) {
      assert.deepEqual(visualEchoes(history), {
        canal: flowing ? "restored" : "damaged", ...(open ? { grove: "damaged" } : {}),
      });
      assert.deepEqual(eastProjection(history, 1), { presentDay: 1, appliedEventSeq: expected.length, flowing, open });
      const ecology = futureEcology(initialEcology(worldId), history, 1);
      assert.deepEqual(ecology.zones.valley, { cover, traces });
      assert.deepEqual(ecology.zones.ridge, { cover: 50, traces: 0 });
      const state = readFuture(prepareFuture(futureAdapter.create(), history, 1));
      assert.equal(herdRoute(state).some(p => p.x === 22 && p.y === 9), open);
      assert.equal(card(history)?.restored, flowing);
      assert.equal(card(history)?.observation, true);
      const before = restoreJournal(worldId, history.events.slice(0, 3));
      assert.deepEqual(visualEchoes(before), { canal: "damaged" });
      assert.deepEqual(eastProjection(before, 1), { presentDay: 1, appliedEventSeq: 3, open: false, flowing: false });
    }
  });
}

// Characterize current synthetic inputs. Reader acceptance does not authorize a graph edge.
test("F0-D readable v6 cards do not authenticate observation provenance", async () => {
  for (const observations of [
    [{ ...look, zone: "ridge" }],
    [{ ...look, parentEventId: "e:2" }],
    [{ ...look, commandId: "observe:out" }],
    [look, { ...look, commandId: "other" }],
  ] satisfies Command[][]) {
    const j = await publish([], observations);
    assert.deepEqual(j.events, stream([...prefix, depart, ...observations, arrive]));
    assert.equal(card(j)?.observation, true);
    assert.equal(progressOf(j).receipts.length, 4);
  }
});

test("F0-D a stale trip ID in a second window still sets the current card", () => {
  const again = { ...east, txId: "again" };
  const j = restoreJournal(worldId, stream([depart, arrive, travel("present.descent", again), look,
    travel("future.descent", { ...home, txId: "second" })]));
  assert.equal(card(j)?.txId, "second");
  assert.equal(card(j)?.observation, true);
  assert.equal(card(restoreJournal(worldId, j.events.slice(0, 2)))?.observation, false);
});

test("F0-D generic past.repair actions affect echoes and traces independently of camp credit", () => {
  const old = { ...valley, kind: "past.repair", commandId: "old", landmark: "canal" };
  const j = restoreJournal(worldId, stream([old, depart, look, arrive]));
  assert.equal(eastProjection(j, 1).flowing, true);
  assert.equal(card(j)?.restored, false);
  const grove = dispatch(j, [fell, { ...valley, kind: "past.repair", commandId: "nursery", landmark: "grove" }]);
  assert.deepEqual(visualEchoes(grove), { canal: "restored", grove: "restored" });
  assert.deepEqual(futureEcology(initialEcology(worldId), grove, 1).zones.valley, { cover: 49, traces: 3 });
  assert.equal(eastProjection(grove, 1).open, true);
});

test("F0-D reject corrupt first deliveries and conflicting replay without consuming the tail", () => {
  const good = stream([...prefix, depart, look, arrive]);
  const seen = good[4];
  const original = restoreJournal(worldId, good);
  const snapshot = structuredClone(progressOf(original));
  for (const batch of [
    [...good.slice(0, 4), { ...look, eventId: "e:5" }],
    [...good.slice(0, 4), good[5], seen],
    [...good.slice(0, 4), { ...seen, seq: 6, eventId: "e:6" }],
    [...good, { ...seen, commandId: "other" }],
    [...good, { ...seen, landmark: "grove" }],
    [...good, { ...seen, seq: 7, eventId: "e:7" }],
    [...good, { ...seen, eventId: "e:7" }],
    [...good.slice(0, 4), { ...seen, worldId: "other" }],
    [...good.slice(0, 4), { ...seen, parentEventId: "e:6" }, good[5]],
    [...good.slice(0, 4), { ...seen, presentDay: 2 }, good[5]],
  ]) assert.throws(() => restoreJournal(worldId, batch));
  for (const bad of [
    { ...fell, worldId: "other", commandId: "bad" },
    { ...fell, parentEventId: "e:99", commandId: "bad" },
    { ...fell, amount: 2 },
    { ...look, landmark: "grove" },
  ] satisfies Command[]) {
    assert.throws(() => dispatch(original, [fell, bad]));
    assert.deepEqual(original.events, good);
    assert.deepEqual(progressOf(original), snapshot);
    assert.deepEqual(dispatch(original, [fell]).events.at(-1), { ...fell, seq: 7, eventId: "e:7" });
  }
});

test("F0-D equal world, date and cursor cannot identify a history", () => {
  const a = restoreJournal(worldId, stream([...prefix, fell]));
  const b = restoreJournal(worldId, stream([...prefix, repair]));
  for (const j of [a, b, a]) {
    assert.deepEqual(eastProjection(j, 1), {
      presentDay: 1, appliedEventSeq: 4, open: j === a, flowing: j === b,
    });
  }
});
