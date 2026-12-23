import assert from "node:assert/strict";
import test from "node:test";
import { createCampActions } from "@/adapters/campActions";
import { campChoice } from "@/adapters/campMechanisms";
import { futureAdapter, prepareFuture, readFuture } from "@/adapters/futureAdapter";
import { manifest, pack } from "@/adapters/storage/manifest";
import { openWorld } from "@/adapters/storage/world";
import { listen } from "@/adapters/woodBell";
import { descentFor } from "@/adapters/worldActions";
import { createContentFixture, createWorldContent } from "@/core/features/flags";
import { createRun } from "@/core/run";
import { getSystems } from "@/core/systems";
import { herdRoute } from "@/features/forestEdge/sim/deer";
import { advance } from "@/features/forestEdge/sim/ecology";
import { balance } from "@/features/forestEdge/sim/state";
import { migrationPath as nightPath } from "@/systems/combat/mechWeapons";
import { pastCommand } from "@/systems/combat/weaponActions";
import { commitDescent, dispatch, expandSlots, newWorld, restoreJournal } from "@/timeline/events";
import { visualEchoes } from "@/timeline/projections/visualEchoes";
const home = { era: "present", kind: "survivor" };
const past = { era: "past", kind: "hero", heroId: "lin_tinder" };
const future = { era: "future", kind: "deer" };
const device = { unlockedHeroes: [], metaUnlocks: [] };
const base = newWorld("bank");
const on = createContentFixture(base, ["mechWeapon"])(base);
const off = createWorldContent(base)(base);
const sys = getSystems();
const common = { worldId: base.worldId, zone: "valley", presentDay: 1 };
const plan = { ...common, commandId: "plans", kind: "past.knowledge_discovered",
  knowledgeId: "sluice", visualEcho: { canal: "damaged" } };
const trip = (activeForm, targetForm, txId) => ({ txId, route: { activeForm, targetForm } });
const away = commitDescent(base, trip(home, past, "first"), device);
const found = dispatch(away, [plan]);
const returned = commitDescent(found, trip(past, home, "back"), device);
function at(id) {
  const run = createRun({ seed: 42, systems: sys });
  const { x, y } = sys.world.objects.get(id);
  Object.assign(run.hero, { x, y });
  return run;
}
const current = journal => manifest("bank", 1, "survival", {}, journal, []);
const job = (world, day, action) => campChoice(current(world), "bank", day, action, action);
test("hook requires the active trip, plans and range. The old route charges once and waits a camp day", async () => {
  const mill = at("old_mill_relay");
  assert.equal(pastCommand(on, away, mill, sys, "first"), null);
  assert.equal(pastCommand(off, found, mill, sys, "first"), null);
  assert.equal(pastCommand(on, found, at("lin_old_cellar"), sys, "pull"), null);
  const pull = pastCommand(on, found, mill, sys, "pull");
  assert.throws(() => dispatch(away, [pull]), /anchor history/);
  assert.throws(() => dispatch(found, [{ ...pull, parentEventId: "e:2" }]), /stale/);
  const cleared = dispatch(found, [pull]);
  assert.equal(dispatch(cleared, [pull]), cleared);
  assert.throws(() => dispatch(cleared, [{ ...pull, kind: "past.wick_lit" }]), /conflict/);
  assert.equal(job(returned, 1, "route"), null);
  let journal = commitDescent(cleared, trip(past, home, "back"), device);
  const stock = { wood: 1, stone: 0 };
  const run = { phase: "play", canReachCell: () => true,
    stockCanPay: cost => Object.entries(cost).every(([k, n]) => stock[k] >= n),
    stockPay: cost => { for (const [k, n] of Object.entries(cost)) stock[k] -= n; },
    serializeSave: () => JSON.stringify(stock),
  };
  let fail = true;
  const live = { worldId: "bank", get current() { return current(journal); },
    presentDay: 1, frozen: false, fail: assert.fail,
    async save(raw, batch) {
      assert.deepEqual(JSON.parse(raw), stock);
      if (fail) return false;
      journal = dispatch(journal, batch);
      return true;
    } };
  const camp = createCampActions(run, live);
  const start = job(journal, 1, "route");
  assert.deepEqual(start.cost, { wood: 1 });
  assert.equal(await camp.publish("canal", start.command, start.cost), "failed");
  assert.equal(stock.wood, 1);
  fail = false;
  await camp.publish("canal", start.command, start.cost);
  assert.equal(stock.wood, 0);
  assert.equal(await camp.repair("canal"), "waiting");
  assert.equal(camp.canRepairCanal(), false);
  assert.equal(job(journal, 1, "finish"), null);
  const started = journal, finish = job(journal, 2, "finish");
  assert.throws(() => dispatch(journal, [{ ...finish.command, presentDay: 1 }]), /construction/);
  assert.equal(visualEchoes(journal).canal, "damaged");
  live.presentDay = 2;
  assert.equal(camp.canRepairCanal(), true);
  await camp.publish("canal", finish.command, finish.cost);
  assert.equal(visualEchoes(restoreJournal("bank", journal.events)).canal, "restored");
  assert.equal(job(journal, 3, "route"), null);
  // Reload the same paid project without the optional mechanism UI.
  journal = restoreJournal("bank", started.events);
  const fallback = createCampActions(run, live);
  live.presentDay = 1;
  assert.equal(await fallback.repair("canal"), "waiting");
  assert.equal(visualEchoes(journal).canal, "damaged");
  live.presentDay = 2;
  assert.equal(await fallback.repair("canal"), "canal");
  assert.equal(await fallback.repair("canal"), "done");
  assert.deepEqual(stock, { wood: 0, stone: 0 });
  assert.equal(journal.events.filter(e => e.kind === "present.landmark_built_or_repaired").length, 1);
  assert.equal(visualEchoes(journal).canal, "restored");
});
test("bell previews both actual herd routes without advancing the journal or drawing randomness", t => {
  const world = dispatch(returned, [{ ...common, commandId: "cut", kind: "present.fell", amount: 1 }]);
  const before = JSON.stringify(world);
  assert.equal(listen(off, world, 1), null);
  assert.equal(listen(on, base, 1), null);
  const rng = t.mock.method(Math, "random", () => assert.fail("RNG draw"));
  const sites = listen(on, world, 1);
  for (let i = 0; i < 20; i++) assert.deepEqual(listen(on, world, 1), sites);
  assert.notDeepEqual(sites[0].path, sites[1].path);
  for (const site of sites) {
    const planted = dispatch(world, [job(world, 1, site.zone).command]);
    assert.equal(job(planted, 1, site.zone), null);
    assert.deepEqual(herdRoute(readFuture(prepareFuture(futureAdapter.create(), planted, 1))), site.path);
  }
  assert.equal(JSON.stringify(world), before);
  assert.equal(rng.mock.callCount(), 0);
});
async function fixture() {
  const map = new Map();
  let fail = "";
  const identity = x => x;
  const page = (flags = on) => openWorld({ worldId: "bank", env: "test", device, flags,
    codecs: { adventure: identity, survival: identity, forest: identity },
    exclusive: work => Promise.resolve().then(() => work(() => {})), freeze: () => () => {},
    storage: {
      getItem: key => map.get(key) ?? null,
      removeItem: key => map.delete(key),
      setItem(key, value) {
        if (fail && key.endsWith(fail)) throw new Error("quota");
        map.set(key, value);
        if (fail === "lost" && key.endsWith(":manifest")) throw new Error("lost ack");
      },
    },
  });
  const save = async (shard, txId, commands = []) => {
    const p = page();
    const expectedRev = p.load().current?.rev ?? 0;
    const request = { kind: expectedRev ? "autosave" : "create", shard, txId, expectedRev, commands };
    await p.write(request, txId);
    return request;
  };
  async function stage(activeForm, targetForm, txId, flags = on) {
    const source = page(flags);
    const { current } = source.load();
    const request = descentFor(current, { activeForm, targetForm }, txId);
    const shard = targetForm === home ? "survival" : "adventure";
    const intent = { kind: "transfer", shard, expectedRev: current.rev, txId, descent: request };
    const tx = await source.write(intent, txId);
    assert.equal(tx.status, "staged");
    return { tx, view: () => page(flags).target(txId, tx.ticket, tx.expectedRev), intent };
  }
  await save("survival", "new");
  await (await stage(home, past, "first")).view().confirm(true);
  await save("adventure", "find", [plan]);
  await (await stage(past, home, "back")).view().confirm(true);
  const second = await stage(home, past, "second");
  assert.equal(page().load().current.relics.capacity, 1);
  await second.view().confirm(true);
  const { journal, current } = page().load();
  assert.equal(current.relics.capacity, 2);
  assert.equal(current.relics.slots[0].itemId, "sluice_fragment");
  const wick = pastCommand(on, journal, at("final_beacon"), sys, "light");
  await assert.rejects(page(off).write({ kind: "autosave", shard: "adventure", txId: wick.commandId,
    expectedRev: current.rev, commands: [wick] }, wick.commandId), /invalid anchor transaction/);
  const light = await save("adventure", wick.commandId, [wick]);
  return { page, stage, save, map, light, fault: key => { fail = key; } };
}
for (const fault of [":survival:A", ":pending", "ticket", "damage", "frame", ":manifest", "lost"]) {
  test("wick transfer preserves the published source or one receipt after " + fault, async () => {
    const f = await fixture();
    const start = () => f.stage(past, home, "return");
    const source = f.page().load();
    assert.throws(() => commitDescent(source.journal, trip(past,home,"skip"), device), /missing wick/);
    if ([":survival:A", ":pending"].includes(fault)) {
      f.fault(fault);
      await assert.rejects(start(), /quota/);
    } else {
      const { tx, view } = await start();
      assert.equal(f.page().load().current.relics.slots[1], undefined);
      if (fault === "ticket") assert.throws(() => f.page().target("return", "wrong", tx.expectedRev));
      if (fault === "damage") {
        const key = [...f.map.keys()].find(k => k.endsWith(":survival:A"));
        f.map.set(key, "broken");
        assert.throws(view, /damaged/);
      }
      if (fault === "frame") await view().confirm(false);
      if (fault === ":manifest" || fault === "lost") {
        f.fault(fault);
        await assert.rejects(view().confirm(true), /quota|lost ack/);
      }
    }
    f.fault("");
    const cold = f.page().load();
    if (fault !== "lost") {
      assert.deepEqual(cold.current, source.current);
      if (cold.pending) await f.page().abort(cold.pending);
      await (await start()).view().confirm(true);
    }
    const published = f.page().load();
    assert.equal(published.current.relics.receipts.length, 2);
    assert.equal(published.current.relics.slots[1].itemId, "wick_tag");
    assert.equal(f.page().target("return", "retry", 0).replayed, true);
    assert.deepEqual(f.page().load().current, published.current);
  });
}
test("future nights require present confirmation and survive sleep, cold replay and re-entry", async () => {
  const f = await fixture();
  await (await f.stage(past, home, "return")).view().confirm(true);
  const { journal } = f.page().load();
  const visit = w => commitDescent(w, trip(home, future, "watch"), device);
  assert.equal(nightPath(on, visit(journal), true), null);
  const confirm = job(journal, 1, "confirm").command;
  assert.throws(() => dispatch(journal, [{ ...confirm, parentEventId: "e:1" }]), /receipt/);
  const req = await f.save("survival", confirm.commandId, [confirm]);
  assert.equal((await f.page().write(req, confirm.commandId)).replayed, true);
  await assert.rejects(f.page().write(req, "changed"), /conflict/);
  const cold = f.page().load().journal;
  const deer = visit(cold);
  assert.equal(nightPath(off, deer, true), null);
  assert.equal(nightPath(on, deer, false), null);
  const state = readFuture(prepareFuture(futureAdapter.create(), deer, 1));
  const route = herdRoute(state);
  for (let i = 0; i < 3; i++) {
    advance(state, balance.dusk - state.minute, true);
    assert.equal(nightPath(on, deer, Boolean(state.night)), "migrationLightPath");
    assert.deepEqual(state.night.deer, route);
    advance(state, balance.dayEnd - state.minute, true);
  }
  const back = commitDescent(deer, trip(future, home, "leave"), device);
  const next = commitDescent(back, trip(home, future, "again"), device);
  assert.equal(nightPath(on, next, true), "migrationLightPath");
  assert.deepEqual(herdRoute(readFuture(prepareFuture(JSON.stringify(state), next, 1))), route);
});
test("cold reads reject missing transaction identity and retain original bytes", async () => {
  const f = await fixture();
  const key = [...f.map.keys()].find(k => k.endsWith(":manifest"));
  const { data } = JSON.parse(f.map.get(key));
  data.transactions.at(-1).txId = "other";
  const invalid = pack(key, data);
  f.map.set(key, invalid);
  assert.throws(() => f.page().load(), /inconsistent manifest/);
  assert.equal(f.map.get(key), invalid);
});
test("a full socket cannot light the wick. A prior arbitrary relic is no confirmation", () => {
  const beacon = at("final_beacon");
  const acquire = instanceId => commitDescent(found, {
    ...trip(past, home, "legacy"),
    relic: { txId:"legacy", kind:"acquire", slot:0, itemId:"wick_tag", instanceId },
  }, device);
  const other = commitDescent(expandSlots(acquire("old.wick"), "space", 2), trip(home, past, "visit"), device);
  const lit = dispatch(other, [pastCommand(on, other, beacon, sys, "ignite")]);
  const back = commitDescent(lit, descentFor(current(lit), trip(past, home, "ret").route, "ret"), device);
  assert.deepEqual(Object.values(current(back).relics.slots).map(s => s.instanceId), ["old.wick", "beacon.wick"]);
  const legacy = restoreJournal("bank", JSON.parse(JSON.stringify(acquire("beacon.wick").events)));
  assert.equal(job(legacy, 1, "confirm"), null);
  assert.throws(() => dispatch(legacy, [{ ...common, kind:"present.wick_confirmed",
    parentEventId: legacy.events.at(-1).eventId, commandId:"mech:forged:0" }]), /receipt/);
  const expanded = commitDescent(expandSlots(legacy, "expand", 2), trip(home,past,"expanded"), device);
  assert.equal(pastCommand(on, expanded, beacon, sys, "reserved"), null);
  assert.equal(descentFor(current(expanded), trip(past, home, "ret").route, "ret").relic, undefined);
  const second = commitDescent(legacy, trip(home,past,"second"), device);
  assert.equal(pastCommand(on, second, beacon, sys, "light"), null);
  assert.throws(() => dispatch(second, [{ ...common, kind:"past.wick_lit",
    parentEventId: second.events.at(-1).eventId, commandId:"mech:light:0" }]), /slot unavailable/);
});
test("disabled cold return settles one published wick and rejects new anchor writes", async () => {
  const f = await fixture();
  const { view, intent } = await f.stage(past, home, "return", off);
  assert.equal(f.page(off).load().current.relics.slots[1], undefined);
  await view().confirm(true);
  assert.equal((await f.page(off).write(intent, "return")).replayed, true);
  const { current } = f.page(off).load();
  assert.equal(current.activeForm.era, "present");
  assert.equal(current.relics.receipts.filter(r => r.itemId === "wick_tag").length, 1);
  assert.equal(current.relics.slots[1].instanceId, "beacon.wick");
});
test("the original publication rejects a same-ID type swap on retry and after confirmation", async () => {
  const f = await fixture();
  const swapped = { ...f.light.commands[0], kind: "past.silt_cleared" };
  await assert.rejects(f.page().write({ ...f.light, commands: [swapped] }, f.light.txId), /txId conflict/);
  const key = [...f.map.keys()].find(k => k.endsWith(":manifest"));
  const original = f.map.get(key);
  const { data: isolated } = JSON.parse(original);
  assert.equal(isolated.events.at(-1).kind, "past.wick_lit");
  isolated.events.at(-1).kind = swapped.kind;
  assert.doesNotThrow(() => restoreJournal("bank", isolated.events));
  f.map.set(key, pack(key, isolated));
  assert.throws(() => f.page().load(), /batch chain/);
  f.map.set(key, original);
  await (await f.stage(past, home, "return")).view().confirm(true);
  const { command } = job(f.page().load().journal, 1, "confirm");
  await f.save("survival", command.commandId, [command]);
  const { data } = JSON.parse(f.map.get(key));
  data.events.find(e => e.commandId === swapped.commandId).kind = swapped.kind;
  f.map.set(key, pack(key, data));
  assert.throws(() => f.page().load(), /batch chain/);
  assert.throws(() => restoreJournal("bank", data.events), /missing wick receipt/);
});
