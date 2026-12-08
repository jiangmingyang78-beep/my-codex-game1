import assert from "node:assert/strict";
import test from "node:test";
import { buildHudModel } from "@/core/hud";
import { runtimeFor } from "@/systems/combat/riposteState";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

test("The touch Dash HUD flag follows posture without replacing Fullness or cooldown", () => {
	const sys = getTestSystems();
	const state = createTestRun({ systems: sys, hero: { hunger: 80 } });
	const runtime = runtimeFor(state);
	assert.equal(buildHudModel(state, sys).dashBlockedByPosture, undefined);
	runtime.postureBrokenSec = 0.45;
	assert.equal(buildHudModel(state, sys).dashBlockedByPosture, true);
	assert.equal(buildHudModel(state, sys).canFuelDash, true);
	assert.equal(buildHudModel(state, sys).dashCooldown, 0);
	runtime.postureBrokenSec = 0;
	state.hero.hunger = 0;
	assert.equal(buildHudModel(state, sys).dashBlockedByPosture, undefined);
	assert.equal(buildHudModel(state, sys).canFuelDash, false);
});
