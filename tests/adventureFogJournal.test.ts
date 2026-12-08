import assert from "node:assert/strict";
import test from "node:test";
import { buildFieldJournal } from "@/game/session/fieldJournal";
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
	state.regionId = "camp_edge";
	assert.equal(buildFieldJournal(state, sys, []).location.hazard, "");
});
