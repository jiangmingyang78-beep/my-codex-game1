import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkedTables } from "../scripts/lib/nested-content.mjs";
import tree from "@/data/landmarks/ancientTree.json";
import lighthouse from "@/data/landmarks/lighthouse.json";
import test from "node:test";
import { createContentFixture, createWorldContent } from "@/core/features/flags";
import { checkMechWeapons, weaponVerb } from "@/core/schema/mechWeapons";
import data from "@/data/abilities/mechWeapons.json";
import { cappedMultiplier, mechWeapon, migrationPath, previewIntents } from "@/systems/combat/mechWeapons";
import { descentFor } from "@/adapters/worldActions";
import { campChoice } from "@/adapters/campMechanisms";
import { commitDescent, dispatch, expandSlots, newWorld, progressOf, restoreJournal } from "@/timeline/events";
import { visualEchoes } from "@/timeline/projections/visualEchoes";

const home = newWorld("valley");
const off = createWorldContent(home)(home);
const on = createContentFixture(home, ["mechWeapon"])(home);
const device = { unlockedHeroes: [], metaUnlocks: [] };
const present = { era: "present", kind: "survivor" };
const hero = { era: "past", kind: "hero", heroId: "lin_tinder" };
const deer = { era: "future", kind: "deer" };
const trip = { txId: "visit", route: { activeForm: present, targetForm: hero } };
const past = commitDescent(home, trip, device);
const future = commitDescent(home, {
  txId: "watch", route: { activeForm: present, targetForm: deer },
}, device);
const hook = {
  worldId: home.worldId, txId: trip.txId, parentEventId: past.events[0].eventId,
  weaponId: "canalHook", kind: "use", intentId: "pull", commandId: "mech:pull:0",
};
const wick = { ...hook, weaponId: "emberWick", intentId: "light", commandId: "mech:light:0" };
const snapshot = world => JSON.stringify([world.events, progressOf(world), visualEchoes(world)]);

test("G3 defaults expose neither definitions, proposals nor a night path", () => {
  for (const row of data) assert.equal(mechWeapon(off, row.id), null);
  assert.equal(previewIntents(off, past, [hook]), null);
  assert.equal(migrationPath(off, future, true, "Lighthouse.Wick.Lit"), null);
});

test("closed weapon shapes enforce a single verb and anchor without weather or stats", () => {
  for (const verb of ["guide", "mend", "illuminate", "listen"]) weaponVerb(verb, "verb");
  assert.throws(() => weaponVerb("attack", "verb"));
  const check = rows => checkMechWeapons(rows, "abilities/mechWeapons.json");
  check(data);
  const [canal, tree, beacon] = data;
  for (const patch of [
    { verb: ["guide", "mend"] }, { verb: "listen" }, { anchor: ["canal"] },
    { anchor: "ancientTree" }, { tags: ["Weather.Override"] },
    { route: { ...canal.route, extraDays: 0 } }, { eraQuestion: "Weather.Override" },
  ]) assert.throws(() => check([{ ...canal, ...patch }, tree, beacon]));
  assert.throws(() => check([tree, tree, beacon]));
  for (const eraQuestion of ["Good", "Bad", "好", "坏"])
    assert.throws(() => check([canal, { ...tree, eraQuestion }, beacon]));
  for (const patch of [{ slots: 2 }, { power: 1 }, { tag: "Weather.Override" }])
    assert.throws(() => check([canal, tree, { ...beacon, token: { ...beacon.token, ...patch } }]));
});

test("up to three finite multipliers saturate at each step", () => {
  assert.equal(cappedMultiplier([], 5), 1);
  assert.equal(cappedMultiplier([2, 1.5], 5), 3);
  assert.equal(cappedMultiplier([2, 3, 0.5], 5), 2.5);
  assert.equal(cappedMultiplier([1e200, 1e200, 2], 10), 10);
  for (const factors of [[1, 1, 1, 1], [NaN], [Infinity], [-1]])
    assert.throws(() => cappedMultiplier(factors, 3));
  for (const cap of [NaN, Infinity, 0]) assert.throws(() => cappedMultiplier([2], cap));
});

test("mend and illuminate stay pending and replay against a restored trip", () => {
  const before = snapshot(past);
  const expected = previewIntents(on, past, [hook, wick]);
  assert.deepEqual(expected.map(p => p.action), ["pullSiltStone", "Lighthouse.Wick.Lit"]);
  assert.deepEqual(mechWeapon(on, "canalHook").route,
    { id: "followOldChannel", materials: "less", extraDays: 1 });
  const restored = restoreJournal(home.worldId, JSON.parse(JSON.stringify(past.events)));
  const retries = Array.from({ length: 50 }, () => [{ ...hook }, { ...wick }]).flat();
  assert.deepEqual(previewIntents(on, restored, retries), expected);
  assert.equal(snapshot(restored), before);
  assert.equal(snapshot(past), before);
  const next = { ...hook, intentId: "again", commandId: "mech:again:0" };
  assert.equal(previewIntents(on, past, [hook, next]).length, 2);
  assert.throws(() => previewIntents(on, past, [hook, { ...hook, weaponId: "emberWick" }]), /intentId/);
  assert.throws(() => previewIntents(on, past, [hook, { ...wick, commandId: hook.commandId }]), /commandId/);
  assert.throws(() => previewIntents(on, past, [{ ...hook, damage: 1 }]), /unexpected/);
});

test("missing, stale and foreign causes cannot produce proposals", () => {
  const returned = commitDescent(past, {
    txId: "return", route: { activeForm: hero, targetForm: present },
  }, device);
  const later = commitDescent(returned, { ...trip, txId: "later" }, device);
  for (const item of [hook, wick]) {
    for (const world of [home, returned, future, later])
      assert.throws(() => previewIntents(on, world, [item]), /descent/);
    for (const patch of [{ parentEventId: "e:9" }, { txId: "other" }, { worldId: "other" }])
      assert.throws(() => previewIntents(on, past, [{ ...item, ...patch }]));
  }
});

test("present and future reject damage without commands or state changes", () => {
  for (const world of [home, future]) {
    const before = snapshot(world);
    for (const { id } of data)
      assert.deepEqual(previewIntents(on, world, [{ ...hook, kind: "damage", weaponId: id }]), []);
    assert.equal(snapshot(world), before);
  }
});

test("listen reads only, and only a confirmed wick reveals a future night path", t => {
  const before = [snapshot(home), snapshot(future)];
  const random = t.mock.method(Math, "random", () => assert.fail("unexpected draw"));
  const bell = { ...hook, weaponId: "woodBell" };
  for (let i = 0; i < 50; i++) {
    assert.equal(mechWeapon(on, "woodBell").preview, "deerPaths");
    assert.deepEqual(previewIntents(on, home, [bell]), []);
    assert.equal(mechWeapon(off, "woodBell"), null);
  }
  const token = mechWeapon(on, "emberWick").token;
  assert.deepEqual(token, { tag: "Lighthouse.Wick.Lit", slots: 1 });
  assert.equal(migrationPath(on, future, true, null), null);
  assert.equal(migrationPath(on, home, true, token.tag), null);
  assert.equal(migrationPath(on, future, false, token.tag), null);
  assert.equal(migrationPath(on, future, true, token.tag), null);
  assert.equal(migrationPath(on, future, true), null);
  assert.throws(() => migrationPath(on, { ...future, events: [{ kind: "present.wick_confirmed" }] }, true), /unverified/);
  assert.equal(random.mock.callCount(), 0);
  assert.deepEqual([snapshot(home), snapshot(future)], before);
});

test("production data requires all three weapons and matching landmark references", t => {
  const root = mkdtempSync(join(tmpdir(), "mech-weapons-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const folder of ["abilities", "landmarks"]) mkdirSync(join(root, folder));
  const write = (path, value) => writeFileSync(join(root, path), JSON.stringify(value));
  const check = () => checkedTables(root, undefined, { requireMechWeapons: true });
  write("landmarks/ancientTree.json", tree);
  write("landmarks/lighthouse.json", lighthouse);
  assert.throws(check, /mechWeapons.json/);
  write("abilities/mechWeapons.json", data);
  assert.equal(check().size, 0);
  write("landmarks/lighthouse.json", { ...lighthouse, beaconId: "another" });
  assert.throws(check, /beaconId/);
  write("landmarks/lighthouse.json", lighthouse);
  write("abilities/mechWeapons.json", data.map(row => ({ ...row, tags: ["Weather.Override"] })));
  assert.throws(check, /tags/);
});

test("a legacy wick_tag in another instance neither confirms nor collides with the lit wick", () => {
  const base = { worldId: home.worldId, presentDay: 1, zone: "valley" };
  const plans = dispatch(past, [{ ...base, kind: "past.knowledge_discovered", commandId: "plans",
    knowledgeId: "sluice", visualEcho: { canal: "damaged" } }]);
  const route = { activeForm: hero, targetForm: present };
  const legacy = commitDescent(plans, { txId: "old", route,
    relic: { kind: "acquire", txId: "old", slot: 0, instanceId: "old.wick", itemId: "wick_tag" } }, device);
  const state = w => ({ ...progressOf(w), events: w.events });
  const confirm = w => campChoice(state(w), w.worldId, 1, "confirm", "check");
  assert.equal(confirm(legacy), null);
  const second = commitDescent(expandSlots(legacy, "expand", 2), { ...trip, txId: "again" }, device);
  const lit = dispatch(second, [{ ...base, kind: "past.wick_lit", commandId: "mech:lit:0",
    parentEventId: second.events.at(-1).eventId }]);
  const back = commitDescent(lit, descentFor(state(lit), route, "return"), device);
  const { slots, receipts } = progressOf(back).relics;
  assert.equal(slots[0].instanceId, "old.wick");
  assert.equal(slots[1].instanceId, "beacon.wick");
  assert.equal(receipts.length, 2);
  const { command } = confirm(back);
  assert.equal(command.parentEventId, back.events.at(-1).eventId);
  assert.equal(confirm(dispatch(back, [command])), null);
});
