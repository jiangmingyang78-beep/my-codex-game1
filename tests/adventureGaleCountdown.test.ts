import assert from "node:assert/strict";
import { test } from "node:test";
import { buildFieldJournal } from "@/game/session/fieldJournal";
import { evaluateRegionModifiers } from "@/systems/world/regionModifiers";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

test("The journal countdown uses the active gust boundaries and resets after calm", () => {
	const sys = getTestSystems();
	const state = createTestRun({ regionId: "ice_gorge" });
	for (const [elapsedSec, expected, active] of [
		[14.25, "Next gust in 7 s.", false],
		[20.99, "Next gust in 1 s.", false],
		[21, "Gust underway · ends in 4 s.", true],
		[24.99, "Gust underway · ends in 1 s.", true],
		[25, "Next gust in 21 s.", false],
	] as const) {
		state.elapsedSec = elapsedSec;
		const { description, hazard } = buildFieldJournal(state, sys, []).location;
		assert.ok(description.endsWith(expected), description);
		assert.match(hazard, /Stay inside a fire station/);
		assert.equal(evaluateRegionModifiers(state, sys).galeActive, active);
	}
	state.regionId = "camp_edge";
	assert.doesNotMatch(
		buildFieldJournal(state, sys, []).location.description,
		/gust/i,
	);
});
