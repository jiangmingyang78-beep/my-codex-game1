import assert from "node:assert/strict";
import test from "node:test";
import { provisionAction } from "@/survival/provisionEffects.js";

test("Survival distinguishes drinks from food and healing item labels", () => {
	for (const tea of ["pineTea", "winterleafInfusion"])
		assert.deepEqual(provisionAction(tea, undefined), {
			label: "Drink",
			receipt: "Drank",
		});
	assert.deepEqual(provisionAction("bandage", 2), {
		label: "Use",
		receipt: "Used",
	});
	assert.deepEqual(provisionAction("berry", undefined), {
		label: "Eat",
		receipt: "Ate",
	});
});
