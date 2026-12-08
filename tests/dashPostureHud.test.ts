import assert from "node:assert/strict";
import test from "node:test";
import { HUD_ENTITY, DashTrait } from "@/core/ecs/hudTraits";
import { TraitWorld } from "@/core/ecs/traitWorld";
import { publishHudTraits } from "@/core/hud";
import type { RunState, Systems } from "@/core/types";

function readHud(state: RunState, sys: Systems) {
  const world = new TraitWorld();
  publishHudTraits(world, HUD_ENTITY, state, sys);
  return world.read(HUD_ENTITY, DashTrait)!;
}
import { runtimeFor } from "@/systems/combat/riposteState";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

test("The touch Dash HUD flag follows posture without replacing Fullness or cooldown", () => {
	const sys = getTestSystems();
	const state = createTestRun({ systems: sys, hero: { hunger: 80 } });
	const runtime = runtimeFor(state);
	assert.equal(readHud(state, sys).blocked, false);
	runtime.postureBrokenSec = 0.45;
	assert.equal(readHud(state, sys).blocked, true);
	assert.equal(readHud(state, sys).fueled, true);
	assert.equal(readHud(state, sys).cooldown, 0);
	runtime.postureBrokenSec = 0;
	state.hero.hunger = 0;
	assert.equal(readHud(state, sys).blocked, false);
	assert.equal(readHud(state, sys).fueled, false);
});
