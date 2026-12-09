import assert from "node:assert/strict";
import { test } from "node:test";
import { tickFarmPlot } from "@/survival/farmPlotClock.js";
import { growNearSacredTrees } from "@/survival/mythTreeRuntime.js";
import { survivalWorldDetails } from "@/survival/survivalWorldDetails.js";
import { survivalCellKey } from "@/systems/survival/survivalBiomes";

test("F1 harvest estimate includes the live crop growth bonus from Fusang", () => {
	const near = { x: 4, y: 16 };
	const far = { x: 6, y: 16 };
	const plot = { crop: "wheat", water: 30, growth: 0 };
	const run = {
		survival: {
			age: 20,
			myth: {},
			plots: {
				[survivalCellKey(near.x, near.y)]: { ...plot },
				[survivalCellKey(far.x, far.y)]: { ...plot },
			},
		},
		plantRegistry: new Map([
			["3,15", { tx: 3, ty: 15, stage: 2, plantId: "fusang_sapling" }],
		]),
		cultivatedAt: () => null,
		dailyClock: { day: 1, duskStart: 100, nightStart: 140 },
		dayTime: 20,
		contentById: new Map([["wheat", { name: "Wheat" }]]),
		weatherMods: { name: "Clear", autoWater: false, plantGrowthMult: 1 },
	};
	const details = survivalWorldDetails(run, {});
	const rows = (cell: { x: number; y: number }) =>
		Object.fromEntries(details.read({ cell })?.rows ?? []);
	const accelerated = rows(near);
	assert.equal(accelerated["Nearby tree warmth"], "×1.25");
	assert.equal(accelerated["Growth remaining"], "~15 s at current rate");
	assert.equal(rows(far)["Growth remaining"], "~19 s at current rate");
	assert.ok(!("Nearby tree warmth" in rows(far)));

	const after = { ...plot };
	const multiplier = growNearSacredTrees(run, near.x, near.y, false, false);
	tickFarmPlot(after, 14, false, run.weatherMods, multiplier);
	assert.ok(after.growth < 24);
	tickFarmPlot(after, 1, false, run.weatherMods, multiplier);
	assert.equal(after.growth, 24);
	assert.deepEqual(run.survival.plots[survivalCellKey(near.x, near.y)], plot);

	run.dayTime = 160;
	assert.equal(rows(near)["Growth remaining"], "Paused");
	assert.ok(!("Nearby tree warmth" in rows(near)));
});
