import assert from "node:assert/strict";
import test from "node:test";
import { buildFieldJournal } from "@/game/session/fieldJournal";
import { evaluateRegionModifiers } from "@/systems/world/regionModifiers";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

test("Fog guidance names each region's existing nighttime torch penalty", () => {
	const sys = getTestSystems();
	const state = createTestRun();
	const fogs = sys.data.regionList.filter(
		(region) => region.environmentRule?.type === "dense_fog_bog",
	);
	const warnings = fogs.map((region) => {
		state.regionId = region.id;
		return buildFieldJournal(state, sys, []).location.hazard;
	});
	assert.equal(warnings.length, 2);
	assert.match(warnings[0], /Outside firelight at night.*40% faster/);
	assert.match(warnings[1], /Outside firelight at night.*25% faster/);
	for (const warning of warnings) {
		assert.match(warning, /Iron Lantern or Ember Lantern/);
		assert.match(warning, /Stay on paths to avoid bog slowdown/);
	}
	for (const region of fogs) {
		state.regionId = region.id;
		for (const id of ["lantern", "ember_lantern"]) {
			state.inventory = { [id]: 1 };
			assert.equal(evaluateRegionModifiers(state, sys).lightDrainMult, 1);
			const hazard = buildFieldJournal(state, sys, []).location.hazard;
			assert.match(hazard, /Your lantern cancels/);
			assert.match(hazard, /Stay on paths to avoid bog slowdown/);
			assert.doesNotMatch(hazard, /% faster/);
		}
	}
	state.regionId = "camp_edge";
	assert.equal(buildFieldJournal(state, sys, []).location.hazard, "");
});
