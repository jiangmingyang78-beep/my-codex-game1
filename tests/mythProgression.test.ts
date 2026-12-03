import assert from "node:assert/strict";
import test from "node:test";
import { bundleMilestones as milestones } from "@/core/bundleMilestoneSystem";
import { advanceMachine, machineSalvage } from "@/core/machineProcessing";
import recipes from "@/data/survivalRecipes.json";
import {
  domains, factor, journal, petition, record, rules, syncSigns,
} from "@/systems/omens/almanac.js";
import {
  altarOfferingInterval, omenReadings, omenTravelMultiplier,
  traditionOf, traditionProgress,
} from "@/systems/omens/traditions.js";
import { bundleBlueprintProblem } from "@/systems/survival/bundleBlueprints";
import { tickHearth } from "@/systems/survival/campProjects";
import { facilities, packRules, readFacility, repairCampFacilities } from "@/systems/survival/facilities";
import { syncPack } from "@/systems/survival/packStorage";
import { readSupplyLedger, settleSupplyOrder, supplyOffers } from "@/systems/survival/supplyRoutes";
import { survivalCellKey } from "@/systems/survival/survivalBiomes";
import { fresh, p } from "./fixtures/omenSurvey.js";

function recordsFor(tradition: string) {
  return Object.fromEntries(omenReadings
    .filter((row) => traditionOf(row) === tradition)
    .map(({ id }) => [id, [{ day: 1, ...p }]]));
}

test("all 16 cross-cultural readings come from seeded draws and enter the saved book", () => {
  const collected = new Set();
  for (let seed = 0; seed < 30; seed++) {
    const s = fresh(seed);
    const j = journal(s);
    for (const domain of domains) j.facilities[domain] = { ...p, level: 3 };
    for (let day = 1; day <= 15; day++) {
      syncSigns(s, day, 3, "clear");
      for (const domain of domains) record(s, domain, p);
    }
    const saved = JSON.parse(JSON.stringify(j));
    for (const [id, times] of Object.entries(saved.records)) {
      assert.ok(Array.isArray(times) && times.length > 0);
      collected.add(id);
    }
  }
  for (const row of omenReadings.filter((read) => traditionOf(read) !== "cn"))
    assert.ok(collected.has(row.id), row.id);
  assert.deepEqual(traditionProgress(recordsFor("in")), { cn: 0, in: 8, jp: 0 });
});

test("the existing domain mastery and the Chinese Resolve perk use the original collection", () => {
  const s = fresh();
  syncSigns(s, 3, 3, "clear");
  const j = journal(s);
  j.records = recordsFor("cn");
  assert.equal(factor(j, "LeyLine"), rules.levels[0].factor + rules.mastery);
  for (const domain of domains.slice(0, 2)) {
    j.facilities[domain] = { ...p, level: 1 };
    const warning = omenReadings.find((row) => row.domain === domain && !row.good)!;
    j.daily[domain] = { id: warning.id, active: true, rolls: 0, locked: false };
  }
  assert.match(petition(s, domains[0], "accept", p), /Resolve \+2/);
  assert.match(petition(s, domains[1], "accept", p), /Resolve \+1/);
  assert.equal(j.focus, 3);
});

test("completed books affect travel and hearth fuel and save an actual altar offering", () => {
  const jp = { records: recordsFor("jp") };
  assert.equal(omenTravelMultiplier(jp, false, 0, 0), 1);
  assert.equal(omenTravelMultiplier(jp, true, 0, 0), 1.06);
  assert.equal(omenTravelMultiplier(jp, false, 0.12, 0), 1.06);
  assert.equal(omenTravelMultiplier(jp, false, 0, 1), 1.06);
  const omens = { records: recordsFor("in") };
  const base = { fuel: 100, stock: {}, campProjects: {} };
  const discounted = { ...base, omens };
  tickHearth(base, 20, 1, 1, false);
  tickHearth(discounted, 20, 1, 1, false);
  assert.ok(Math.abs((100 - discounted.fuel) / (100 - base.fuel) - 0.9) < 1e-9);

  const altar = facilities.agni_altar;
  if (altar.kind !== "process") throw new Error("Altar must be a processor");
  const recipe = { cost: recipes.sacred_ash.cost, count: recipes.sacred_ash.count };
  const period = altarOfferingInterval(omens);
  const state = readFacility(altar, { stock: { homa_ghee: 9 } });
  for (let n = 0; n < 9; n++) advanceMachine(state, altar, recipe, [], 12, packRules, period);
  assert.equal(state.offeringsPaid, 9);
  assert.equal(state.stock.homa_ghee, undefined);
  const loaded = readFacility(altar, JSON.parse(JSON.stringify(state)));
  advanceMachine(loaded, altar, recipe, [], 1, packRules, period);
  assert.equal(loaded.offeringWaived, true);
  const working = readFacility(altar, JSON.parse(JSON.stringify(loaded)));
  assert.deepEqual(machineSalvage(working, altar, recipe), { sacred_ash: 9 });
  advanceMachine(working, altar, recipe, [], 11, packRules, period);
  advanceMachine(working, altar, recipe, [], 12, packRules, period);
  assert.deepEqual(working.stock, { sacred_ash: 10 });
  assert.equal(working.job, undefined);
});

test("Sanctuary bundles roll back a full-pack donation and unlock their blueprints individually", () => {
  const initial = milestones.read({ unlocked: ["wildcraft"] });
  const chineseStock = { xirang_silt: 2, firewash_fiber: 3, coal: 7, stone: 10 };
  assert.deepEqual(milestones.donate(initial, chineseStock, "emberland-relics", undefined,
    (stock) => syncPack([], stock, 4, 99).length <= 4), { ok: false, reason: "capacity" });
  assert.equal(chineseStock.xirang_silt, 2);
  assert.equal(initial.submitted["emberland-relics"], undefined);
  assert.equal(bundleBlueprintProblem(initial, {}, "agni_altar").includes("Sacred Fire and Dew"), true);
  assert.equal(bundleBlueprintProblem(initial, { wellhead: { wood: 6, stone: 5 } }, "baoli_stepwell"), "");
  const cn = milestones.donate(initial, chineseStock, "emberland-relics");
  if (!cn.ok) throw new Error(cn.reason);
  assert.equal(cn.stock.fusang_seedling, 1);
  assert.equal(cn.stock.dushuo_seedling, 1);
  assert.equal(cn.stock.stone, 10);

  const india = milestones.donate(cn.progress, { homa_ghee: 1, soma_dew: 2, wheat: 6 }, "sacred-fire-and-dew");
  if (!india.ok) throw new Error(india.reason);
  assert.equal(india.stock.parijata_seedling, 1);
  assert.equal(india.stock.sacred_ash, 3);
  assert.equal(india.unlocked, false);
  assert.equal(milestones.planRequirement(india.progress, "agni_altar"), undefined);
  assert.equal(bundleBlueprintProblem(india.progress, {}, "baoli_stepwell"), "");
  assert.equal(milestones.planRequirement(india.progress, "torii_ward"), "Snow Country Wards");

  const japan = milestones.donate(india.progress, { washi_paper: 2, kitsunebi_dust: 2, ofuda: 1 }, "snow-country-wards");
  if (!japan.ok) throw new Error(japan.reason);
  assert.equal(japan.stock.shimenawa, 2);
  assert.equal(japan.stock.washi_paper, recipes.tengu_uchiwa.cost.washi_paper);
  const saved = milestones.read(JSON.parse(JSON.stringify(japan.progress)));
  assert.equal(milestones.planRequirement(saved, "torii_ward"), undefined);
  assert.equal(milestones.perks(saved).repair, 8);
  assert.equal(milestones.perks(saved).gather, 1.05);
  const camp = survivalCellKey(5, 16);
  const remote = survivalCellKey(80, 80);
  const states = { [camp]: readFacility(facilities.sentry, { hp: 0 }), [remote]: readFacility(facilities.sentry, { hp: 25 }) };
  assert.equal(repairCampFacilities(states, { [camp]: "sentry", [remote]: "sentry" }, 8), true);
  assert.equal(states[camp].hp, 8);
  assert.equal(states[remote].hp, 25);
});

test("both rank-three caravans rotate through six orders and settle each new trade once", () => {
  for (const [route, items] of Object.entries({
    hearth: ["soma_dew", "homa_ghee", "sacred_ash"],
    ridge: ["xirang_silt", "washi_paper", "yuki_marrow"],
  })) {
    const ledger = readSupplyLedger({ deliveries: { [route]: 5 } });
    const names = new Set();
    const paid = new Set();
    for (let day = 1; day <= 6; day++) {
      const offer = supplyOffers(52, day, ledger).find((o) => o.id === route)!;
      assert.equal(offer.rank, 3);
      names.add(offer.order.name);
      const item = Object.keys(offer.order.cost).find((k) => items.includes(k));
      if (!item) continue;
      const stock = { ...offer.order.cost };
      assert.ok(settleSupplyOrder(52, day, ledger, stock, route));
      assert.equal(stock[item], 0);
      for (const [reward, count] of Object.entries(offer.order.reward))
        assert.equal(stock[reward], count);
      assert.equal(settleSupplyOrder(52, day, ledger, stock, route), null);
      paid.add(item);
    }
    assert.equal(names.size, 6);
    assert.deepEqual([...paid].sort(), items.sort());
  }
});
