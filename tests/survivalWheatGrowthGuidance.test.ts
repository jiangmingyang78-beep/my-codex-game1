import assert from "node:assert/strict";
import { test } from "node:test";
import { survivalWorldDetails } from "@/survival/survivalWorldDetails.js";
import { readMythState } from "@/systems/myth/mythState";
import { survivalCellKey } from "@/systems/survival/survivalBiomes";

test("wheat inspection advises only missing growing conditions and never changes the plot", () => {
  const cell = { x: 4, y: 16 };
  const plot = { crop: "zuowu-0001", growth: 7, water: 0 };
  const run = {
    survival: {
      age: 100,
      myth: readMythState(),
      plots: { [survivalCellKey(cell.x, cell.y)]: plot },
    },
    contentById: new Map([[plot.crop, { name: "Wheat Plant" }]]),
    cultivatedAt: () => null,
    plantRegistry: new Map(),
    dailyClock: { day: 1, duskStart: 80, nightStart: 90 },
    dayTime: 20,
    weatherMods: { name: "Clear", autoWater: false, plantGrowthMult: 1 },
  };
  const view = survivalWorldDetails(run, {});
  assert.deepEqual(Object.keys(view), ["pick", "read", "enabled"]);
  assert.equal(typeof view.read, "function");
  for (const [time, water, autoWater, growth, hint] of [
    [20, 0, false, 7, "Use the Watering Can on this plot."],
    [100, 0, false, 7, "Water the soil, then wait for daylight."],
    [100, 5, false, 7, "Wait for daylight."],
    [100, 0, true, 7, "Wait for daylight."],
    [85, 5, false, 7, undefined],
    [100, 0, false, 24, undefined],
  ] as const) {
    run.dayTime = time;
    run.weatherMods.autoWater = autoWater;
    Object.assign(plot, { water, growth });
    const detail = view.read({ cell });
    assert.ok(detail);
    const rows = Object.fromEntries(detail.rows);
    assert.equal(rows["Next step"], hint);
    assert.equal(
      rows["Growth remaining"],
      growth === 24
        ? "Ready to harvest"
        : hint
          ? "Paused"
          : "~13 s at current rate",
    );
    assert.deepEqual(plot, { crop: "zuowu-0001", growth, water });
  }
});
