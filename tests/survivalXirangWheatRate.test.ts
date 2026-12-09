import assert from "node:assert/strict";
import { test } from "node:test";
import { tickFarmPlot } from "@/survival/farmPlotClock.js";
import { survivalWorldDetails } from "@/survival/survivalWorldDetails.js";
import { readMythState } from "@/systems/myth/mythState";
import { survivalCellKey } from "@/systems/survival/survivalBiomes";

test("Xirang's reported winter ETA matches the existing wheat tick", () => {
  const cell = { x: 4, y: 16 };
  const plot = { crop: "zuowu-0001", growth: 4, water: 30 };
  const weather = { name: "Clear", autoWater: false, plantGrowthMult: 0.55 };
  const run = {
    survival: {
      myth: { ...readMythState(), xirangTiles: { "4,16": true } },
      plots: { [survivalCellKey(cell.x, cell.y)]: plot },
    },
    contentById: new Map([[plot.crop, { name: "Wheat Plant" }]]),
    cultivatedAt: () => null,
    plantRegistry: new Map(),
    dailyClock: { day: 5, duskStart: 80, nightStart: 95 },
    dayTime: 20,
    weatherMods: weather,
  };
  const rows = () => {
    const detail = survivalWorldDetails(run, {}).read({ cell });
    assert.ok(detail);
    return Object.fromEntries(detail.rows);
  };
  assert.equal(rows()["Xirang soil"], "Winter growth floor ×0.75");
  assert.equal(rows().Weather, "Clear ×0.55");
  const ticked = { ...plot };
  tickFarmPlot(ticked, 1, false, weather, 1, true, true);
  assert.ok(Math.abs(ticked.growth - plot.growth - 0.99) < 1e-9);
  const estimated = Math.ceil(
    (24 - plot.growth) / (ticked.growth - plot.growth),
  );
  assert.equal(rows()["Growth remaining"], `~${estimated} s at current rate`);
  assert.deepEqual(plot, { crop: "zuowu-0001", growth: 4, water: 30 });
  assert.equal(weather.plantGrowthMult, 0.55);

  run.dayTime = 100;
  assert.equal(rows()["Growth remaining"], "Paused");
  assert.equal(rows()["Xirang soil"], undefined);
  run.dayTime = 20;
  run.dailyClock.day = 1;
  assert.equal(rows()["Xirang soil"], undefined);
  assert.equal(rows()["Growth remaining"], "~28 s at current rate");
  run.dailyClock.day = 5;
  weather.plantGrowthMult = 0.85;
  assert.equal(rows()["Xirang soil"], undefined);
  assert.equal(rows()["Growth remaining"], "~18 s at current rate");
});
