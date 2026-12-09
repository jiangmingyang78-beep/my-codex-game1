import assert from "node:assert/strict";
import { test } from "node:test";
import { tickHearth } from "@/systems/survival/campProjects";
import { survivalCampSiteDetails } from "../src/frontend/src/survival/survivalCampSiteDetails.js";

function fixture(restored = false) {
	return {
		sameTile: (a: number, b: number) => a === b,
		survivalCamp: 1,
		well: { name: "Well" },
		camp: { name: "Campfire" },
		survival: { fuel: 4.2, stock: {}, campProjects: {} },
		weatherMods: { fireDrainMult: 1 },
		tuning: { fuelConsumptionMultiplier: 1 },
		mainCampCircle: () => ({ radius: 40 }),
		campProjectDone: (key: string) => key === "wellhead" && restored,
	};
}

test("the camp well distinguishes manual access from its automatic upgrade", () => {
	for (const [restored, upgrade] of [
		[false, "Complete Restore the Well in Camp."],
		[true, "Within 2 tiles with the Watering Can equipped."],
	] as const) {
		const run = { ...fixture(restored), sameTile: Object.is };
		assert.deepEqual(survivalCampSiteDetails(run, run.well), {
			title: "Well",
			rows: [
				["Manual refill", "Use the Watering Can on this well."],
				["Automatic refill", upgrade],
			],
		});
	}
});

test("lit campfire fuel time matches passive depletion without mutating fuel", () => {
	for (const [wind, sheltered, multiplier] of [
		[1, false, 1],
		[1.45, false, 1],
		[1.45, true, 2],
	] as const) {
		const run = {
			...fixture(),
			survival: {
				fuel: 96,
				stock: {},
				campProjects: sheltered ? { windHearth: { stone: 6, wood: 2 } } : {},
			},
			weatherMods: { fireDrainMult: wind },
			tuning: { fuelConsumptionMultiplier: multiplier },
			campProjectDone: (key: string) => key === "windHearth" && sheltered,
		};
		const state = structuredClone(run.survival);
		tickHearth(state, 1, wind, multiplier, false);
		const seconds = Math.ceil(96 / (96 - state.fuel));
		assert.deepEqual(survivalCampSiteDetails(run, run.survivalCamp)?.rows[2], [
			"Fuel time",
			`~${seconds} s at current rate`,
		]);
		assert.equal(run.survival.fuel, 96);
	}
});

test("only lit campfires report remaining fuel time or no passive fuel use", () => {
	const run = fixture();
	run.tuning.fuelConsumptionMultiplier = 0;
	assert.deepEqual(survivalCampSiteDetails(run, 1)?.rows[2], [
		"Fuel time",
		"No passive fuel use",
	]);
	run.survival.fuel = 0;
	assert.equal(survivalCampSiteDetails(run, 1)?.rows.length, 2);
});

test("the camp hearth keeps its existing detail rows; other cells fall through", () => {
	const run = fixture();
	const result = survivalCampSiteDetails(run, run.survivalCamp);
	assert.equal(result?.title, "Campfire");
	assert.equal(result?.rows[0][0], "Fuel");
	assert.match(result?.rows[0][1] ?? "", /^5 \/ \d+$/);
	assert.deepEqual(result?.rows[1], ["Light", "2.5 tiles"]);
	assert.equal(survivalCampSiteDetails(run, 3), null);
});

test("an empty campfire points to refueling instead of a zero light radius", () => {
	const run = fixture();
	run.survival.fuel = 0;
	assert.deepEqual(survivalCampSiteDetails(run, run.survivalCamp)?.rows[1], [
		"Light",
		"Out · Add fuel in the Technology tree.",
	]);
});
