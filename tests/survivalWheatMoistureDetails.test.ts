import assert from "node:assert/strict";
import { test } from "node:test";
import { survivalWorldDetails } from "@/survival/survivalWorldDetails.js";
import { readMythState } from "@/systems/myth/mythState";
import { survivalCellKey } from "@/systems/survival/survivalBiomes";

test("auto-watering during the night does not promise that wheat is growing", () => {
  const cell = { x: 4, y: 16 };
  const plot = { crop: "zuowu-0001", growth: 3, water: 0 };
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
    dayTime: 100,
    weatherMods: {
      name: "Ashen Sleet",
      autoWater: true,
      plantGrowthMult: 1.75,
    },
  };
  const detail = survivalWorldDetails(run, {}).read({ cell })!;
  const rows = Object.fromEntries(detail.rows);
  assert.equal(rows.Moisture, "Weather keeps soil moist");
  assert.equal(rows["Growth remaining"], "Paused");
  assert.equal(rows.Daylight, "Night");
  assert.deepEqual(plot, { crop: "zuowu-0001", growth: 3, water: 0 });

  run.weatherMods.autoWater = false;
  plot.water = 3.1;
  const manual = Object.fromEntries(
    survivalWorldDetails(run, {}).read({ cell })!.rows,
  );
  assert.equal(manual.Moisture, "Watered · 4 s");
  assert.equal(manual["Growth remaining"], "Paused");
});
