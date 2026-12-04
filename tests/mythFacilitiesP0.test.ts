import assert from "node:assert/strict";
import test from "node:test";
import { ElementGrid } from "@/core/elementGrid";
import { readSurvivalCondition } from "@/core/survivalCouplingSystem";
import { tickFarmPlot } from "@/survival/farmPlotClock.js";
import { readMythState } from "@/systems/myth/mythState";
import {
  canBuildSnowShelter,
  fillTaipingVat,
  hasXirang,
  refillTaipingVat,
  shelterOffering,
  shelterShouldThaw,
  snowShelterAt,
  startRitualFacility,
  suppressTaipingFire,
  treatXirang,
} from "@/systems/myth/ritualFacilities";

test("winter shelter spends fullness, preserves embers and accepts one offering per day", () => {
  const world = { myth: readMythState(), age: 120, hunger: 60 };
  assert.equal(canBuildSnowShelter("mild", false, true, 60), false);
  assert.equal(canBuildSnowShelter("winter", false, false, 60), false);
  assert.equal(canBuildSnowShelter("winter", false, true, 60), true);
  startRitualFacility(world, "kamakura_dome", 3, 3, 60);
  assert.equal(world.hunger, 57);
  assert.deepEqual(snowShelterAt(world.myth, 4, 4, 149), { heat: 0.65, sheltered: true });
  assert.deepEqual(snowShelterAt(world.myth, 4, 4, 180), { heat: 0, sheltered: true });
  assert.deepEqual(snowShelterAt(world.myth, 6, 3, 130), { heat: 0, sheltered: false });
  const condition = readSurvivalCondition({ temperature: 40, sanity: 60 });
  const stock = { bread: 2 };
  const lodge = world.myth.facilitiesByTile?.["3,3"];
  assert.equal(lodge?.id, "kamakura_dome");
  if (lodge?.id !== "kamakura_dome") throw new Error("Missing snow shelter");
  assert.equal(shelterOffering(lodge, stock, condition, 4), true);
  assert.equal(shelterOffering(lodge, stock, condition, 4), false);
  assert.deepEqual([stock.bread, condition.temperature, condition.sanity], [1, 70, 85]);
  assert.deepEqual(readMythState(JSON.parse(JSON.stringify(world.myth))), world.myth);
  assert.equal(shelterShouldThaw("winter", false), false);
  assert.equal(shelterShouldThaw("mild", true), false);
  assert.equal(shelterShouldThaw("summer", false), true);
});

test("a filled fire vat spends one charge to quench a local group of fires", () => {
  const events = [];
  const grid = new ElementGrid(16);
  const terrain = { flammable: () => true, fireproof: () => false, snowy: () => false };
  grid.ignite(0, 0, terrain, events);
  grid.ignite(1, 0, terrain, events);
  grid.ignite(4, 0, terrain, events);
  const vat = { id: "taiping_vat" as const, water: 0 };
  assert.equal(suppressTaipingFire(vat, 0, 0, grid, events), false);
  assert.ok(grid.at(0, 0)?.burning);
  const stock = { water: 1 };
  assert.equal(fillTaipingVat(vat, stock), true);
  assert.equal(stock.water, 0);
  assert.equal(suppressTaipingFire(vat, 0, 0, grid, events), true);
  assert.equal(vat.water, 0);
  assert.equal(grid.at(0, 0)?.burning, 0);
  assert.equal(grid.at(1, 0)?.burning, 0);
  assert.ok(grid.at(4, 0)?.burning);
  assert.ok(events.some((event) => event.type === "element.steam"));
  assert.equal(refillTaipingVat(vat, 23, 24), true);
  assert.equal(vat.water, 1);
});

test("Xirang consumes stock once and its saved field loses half as much moisture", () => {
  const myth = readMythState();
  const stock = { xirang_silt: 2 };
  assert.equal(treatXirang(myth, stock, -1, 2, false), false);
  assert.equal(treatXirang(myth, stock, -1, 2, true), true);
  assert.equal(treatXirang(myth, stock, -1, 2, true), false);
  assert.equal(stock.xirang_silt, 1);
  assert.equal(hasXirang(readMythState(JSON.parse(JSON.stringify(myth))), -1, 2), true);
  const treated = { crop: "wheat", growth: 0, water: 10 };
  const untreated = { ...treated };
  const weather = { plantGrowthMult: 0.55, autoWater: false };
  tickFarmPlot(treated, 4, false, weather, 1, true, true);
  tickFarmPlot(untreated, 4, false, weather);
  assert.equal(treated.water, 8);
  assert.equal(untreated.water, 6);
  assert.ok(treated.growth > untreated.growth);
});
