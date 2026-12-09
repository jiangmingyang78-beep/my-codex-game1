import assert from "node:assert/strict";
import { test } from "node:test";
import type { RunState } from "@/core/types";
import { heroMaxHp } from "@/systems/itemEffects";
import { tickHeldTorch } from "@/systems/world/runLight";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

const sys = getTestSystems();

function fuelUsed(
	regionId: RunState["regionId"],
	cloak: boolean,
	phase: RunState["phase"] = "night",
) {
	const state = createTestRun({
		regionId,
		phase,
		hero: { light: 80, inFire: false },
		inventory: cloak ? { fur_cloak: 1 } : {},
	});
	tickHeldTorch(state, sys, 1, [], () =>
		assert.fail("A lit torch cannot deal darkness damage"),
	);
	return 80 - state.hero.light;
}

test("Fur Cloak adds three Health and mitigates existing Ridge storm drain only", () => {
	const base = createTestRun();
	const cap = heroMaxHp(sys.data, {}, base.heroId);
	assert.equal(heroMaxHp(sys.data, { fur_cloak: 1 }, base.heroId), cap + 3);
	for (const regionId of ["frost_ridge", "beacon"] as const) {
		const normal = fuelUsed(regionId, false);
		const cloaked = fuelUsed(regionId, true);
		assert.ok(normal > 0);
		assert.ok(Math.abs(cloaked / normal - 0.75) < 1e-10);
		assert.equal(fuelUsed(regionId, true, "day"), 0);
	}
	assert.equal(fuelUsed("camp_edge", true), fuelUsed("camp_edge", false));
	assert.equal(fuelUsed("ice_gorge", true), fuelUsed("ice_gorge", false));
});
