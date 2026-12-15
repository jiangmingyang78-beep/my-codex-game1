import assert from "node:assert/strict";
import test from "node:test";
import {
  type ProcessRecipe,
  cyclicMachineRecipes,
  machineSalvage,
} from "@/core/machineProcessing";
import {
  advanceSurvivalCondition,
  readSurvivalCondition,
} from "@/core/survivalCouplingSystem";
import recipes from "@/data/survivalRecipes.json";
import { ritualLightSources, tickRitualFacilities } from "@/survival/ritualFacilityRuntime.js";
import {
  automationCellChanged,
  automationFor,
  tickSurvivalAutomation,
} from "@/survival/survivalAutomation.js";
import {
  addAutomationFacility,
  altarAuraAt,
  offerTorii,
  refillAtStepwell,
  removeAutomationFacility,
  stepwellClimate,
  toriiWardAt,
  wardCoverage,
} from "@/systems/myth/mythAutomation";
import { readMythState } from "@/systems/myth/mythState";
import { startRitualFacility } from "@/systems/myth/ritualFacilities";
import { facilities, readFacility } from "@/systems/survival/facilities";
import { fertilizeFarmPlot } from "@/systems/survival/plantSystem";
import { survivalCellKey as cell } from "@/systems/survival/survivalBiomes";

test("Agni's network reserves complete offerings, lights its aura and retains blocked output", () => {
  const altar = cell(2, 3);
  const floor = cell(3, 3);
  const input = cell(4, 3);
  const output = cell(2, 4);
  const spec = facilities.agni_altar;
  assert.equal(spec.kind, "process");
  const recipe = recipes.sacred_ash as unknown as ProcessRecipe;
  const survival = {
    myth: readMythState(),
    builds: { [altar]: "agni_altar", [floor]: "floor", [input]: "chest", [output]: "chest" },
    facilityStates: {
      [altar]: readFacility(spec),
      [input]: readFacility(facilities.chest, { direction: "input", stock: { wheat: 4 } }),
      [output]: readFacility(facilities.chest, { direction: "output", stock: { sacred_ash: 99, driedHerb: 1 } }),
    },
  };
  addAutomationFacility(survival.myth, "agni_altar", 2, 3);
  const states = survival.facilityStates;
  const tick = (dt: number) => tickSurvivalAutomation(survival, recipes, dt);
  tick(0.25);
  assert.equal(states[input].stock.wheat, 4);
  assert.equal(states[altar].job, undefined);
  states[input].stock.driedHerb = 2;
  tick(0.25);
  assert.deepEqual(states[input].stock, { wheat: 2, driedHerb: 1 });
  assert.equal(altarAuraAt(survival.myth, states, 8, 3), true);
  assert.equal(altarAuraAt(survival.myth, states, 9, 3), false);
  const sources: { id: string; radius: number }[] = [];
  ritualLightSources(survival, sources);
  assert.equal(sources[0].id, `altar:${altar}`);
  assert.equal(sources[0].radius, 96);
  const restored = readFacility(spec, JSON.parse(JSON.stringify(states[altar])));
  if (spec.kind !== "process") throw new Error("Altar should be a processor");
  assert.deepEqual(machineSalvage(restored, spec, recipe), { wheat: 2, driedHerb: 1 });
  tick(11.5);
  assert.equal(states[altar].job, "working");
  assert.equal(altarAuraAt(survival.myth, states, 8, 3), true);
  tick(0.25);
  assert.equal(states[altar].job, "ready");
  assert.equal(altarAuraAt(survival.myth, states, 2, 3), false);
  assert.equal(states[output].stock.sacred_ash, 99);
  assert.deepEqual(machineSalvage(states[altar], spec, recipe), { sacred_ash: 1 });
  delete survival.builds[floor];
  automationCellChanged(survival, floor, 3, 3, undefined);
  const { topology } = automationFor(survival);
  assert.notEqual(topology.at(2, 3), topology.at(4, 3));
  states[output].stock.sacred_ash--;
  tick(1);
  assert.equal(states[output].stock.sacred_ash, 99);
  assert.deepEqual(states[input].stock, { wheat: 2, driedHerb: 1 });
  assert.equal(states[altar].job, undefined);
  assert.equal(cyclicMachineRecipes({
    sacred_ash: recipe,
    driedHerb: { cost: { sacred_ash: 1 }, count: 1 },
  }), true);
  const plot = { crop: "wheat", growth: 0, water: 0 };
  assert.equal(fertilizeFarmPlot(plot, "sacred_ash"), true);
  assert.equal(plot.growth, 24 * 0.65);
});

test("Baoli recharges carried Frost Crystal in summer and refills the canteen and nearby vats in winter", () => {
  const survival = { myth: readMythState(), age: 24, hunger: 100 };
  addAutomationFacility(survival.myth, "baoli_stepwell", 0, 0);
  const inventory = { water: 0, frost_crystal: 1 };
  const summer = stepwellClimate(survival.myth, 5, 0, "summer", inventory);
  assert.ok(summer && summer.cooling > 0 && summer.chargePerSec > 0);
  assert.equal(stepwellClimate(survival.myth, 6, 0, "summer", inventory), undefined);
  assert.equal(stepwellClimate(survival.myth, 0, 0, "winter", inventory), undefined);
  assert.equal(stepwellClimate(survival.myth, 0, 0, "summer", {})?.chargePerSec, 0);
  const exposure = { air: 44, groundMoisture: 0, rain: 0, heat: 0, dark: false, elite: false };
  const warm = readSurvivalCondition({ temperature: 70 });
  const cool = { ...warm };
  advanceSurvivalCondition(warm, exposure, inventory, 2, { x: 0, y: 0 }, []);
  advanceSurvivalCondition(cool, {
    ...exposure, air: exposure.air - summer.cooling, coldChargeRate: summer.chargePerSec,
  }, inventory, 2, { x: 0, y: 0 }, []);
  assert.ok(cool.temperature < warm.temperature);
  assert.equal(cool.coldCharge, 2 * summer.chargePerSec);
  assert.equal(refillAtStepwell(survival.myth, inventory, 5, 0, 3), true);
  assert.equal(inventory.water, 3);
  assert.equal(refillAtStepwell(survival.myth, inventory, 5, 0, 3), false);
  startRitualFacility(survival, "taiping_vat", 3, 0, 60);
  startRitualFacility(survival, "taiping_vat", 4, 0, 60);
  let saves = 0;
  tickRitualFacilities({
    survival, weatherMods: { particleKind: "none" },
    campProjectDone: () => false, writeSave: () => saves++,
  }, 23, 4, true);
  assert.deepEqual(survival.myth.facilitiesByTile?.["3,0"], { id: "taiping_vat", water: 1 });
  assert.deepEqual(survival.myth.facilitiesByTile?.["4,0"], { id: "taiping_vat", water: 0 });
  assert.equal(saves, 1);
});

test("Torii ward geometry and Ofuda expiry agree across construction, reload and removal", () => {
  const myth = readMythState();
  const stock = { ofuda: 4 };
  addAutomationFacility(myth, "torii_ward", 0, 0);
  addAutomationFacility(myth, "torii_ward", 8, 0);
  assert.deepEqual(readMythState(JSON.parse(JSON.stringify(myth))), myth);
  assert.equal(toriiWardAt(myth, 0, 0, 3), undefined);
  assert.equal(offerTorii(myth, stock, 0, 0, 3), true);
  assert.equal(offerTorii(myth, stock, 0, 0, 3), false);
  assert.equal(toriiWardAt(myth, 0, 3, 3), "circle");
  assert.equal(toriiWardAt(myth, 4, 2, 3), undefined);
  assert.equal(offerTorii(myth, stock, 8, 0, 4), true);
  assert.equal(toriiWardAt(myth, 4, 2, 4), "corridor");
  assert.equal(toriiWardAt(myth, 4, 2.01, 4), undefined);
  assert.equal(wardCoverage(myth, 4), wardCoverage(myth, 13));
  const loaded = readMythState(JSON.parse(JSON.stringify(myth)));
  assert.equal(toriiWardAt(loaded, 4, 2, 13), "corridor");
  assert.equal(toriiWardAt(loaded, 4, 2, 14), undefined);
  assert.equal(toriiWardAt(loaded, 8, 3, 14), "circle");
  assert.equal(offerTorii(loaded, stock, 0, 0, 14), true);
  assert.equal(toriiWardAt(loaded, 4, 2, 14), "corridor");
  removeAutomationFacility(loaded, 8, 0);
  assert.equal(toriiWardAt(loaded, 4, 2, 14), undefined);
  assert.equal(stock.ofuda, 1);
});
