import assert from "node:assert/strict";
import { test } from "node:test";
import { survivalCampSiteDetails } from "../src/frontend/src/survival/survivalCampSiteDetails.js";

function fixture(restored = false) {
	return {
		sameTile: (a: number, b: number) => a === b,
		survivalCamp: 1,
		well: { name: "Well" },
		camp: { name: "Campfire" },
		survival: { fuel: 4.2 },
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

test("the camp hearth keeps its existing detail rows; other cells fall through", () => {
	const run = fixture();
	const result = survivalCampSiteDetails(run, run.survivalCamp);
	assert.equal(result?.title, "Campfire");
	assert.equal(result?.rows[0][0], "Fuel");
	assert.match(result?.rows[0][1] ?? "", /^5 \/ \d+$/);
	assert.deepEqual(result?.rows[1], ["Light", "2.5 tiles"]);
	assert.equal(survivalCampSiteDetails(run, 3), null);
});
