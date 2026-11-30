import assert from "node:assert/strict";
import { test } from "node:test";
import { tickFarmPlot } from "@/survival/farmPlotClock.js";

const dry = { autoWater: false, plantGrowthMult: 1 };
const rain = { ...dry, autoWater: true };

test("dry winter night drains moisture but leaves wheat growth unchanged", () => {
  const plot = { crop: "wheat", water: 5, growth: 7 };
  tickFarmPlot(plot, 10, true, dry);
  assert.ok(Math.abs(plot.water - 2.2) < 1e-9);
  tickFarmPlot(plot, 10, true, dry);
  assert.deepEqual(plot, { crop: "wheat", water: 0, growth: 7 });
});

test("rain refills the plot at night and growth still waits for daylight", () => {
  const plot = { crop: "wheat", water: 3, growth: 7 };
  tickFarmPlot(plot, 10, true, rain);
  assert.deepEqual(plot, { crop: "wheat", water: 12, growth: 7 });
  tickFarmPlot(plot, 10, false, dry);
  assert.equal(plot.water, 2);
  assert.ok(plot.growth > 7 && plot.growth < 24);
});

test("mature wheat and empty soil retain the existing dry-weather behavior", () => {
  const mature = { crop: "wheat", water: 8, growth: 24 };
  const empty = { crop: null, water: 0, growth: 0 };
  tickFarmPlot(mature, 10, true, dry);
  tickFarmPlot(empty, 10, true, rain);
  assert.equal(mature.water, 8);
  assert.equal(empty.water, 12);
});
