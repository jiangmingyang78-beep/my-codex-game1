import assert from "node:assert/strict";
import { test } from "node:test";
import { HUD_ENTITY } from "@/core/ecs/hudTraits";
import { TraitWorld } from "@/core/ecs/traitWorld";
import { publishHudTraits } from "@/core/hud";
import { getInkState } from "@/features/ink/sim/inkPolarity";
import { InkStatusTrait } from "@/features/ink/sim/inkStatusTrait";
import { tickInkWorld, toggleInkSeal } from "@/features/ink/sim/inkWorldSim";
import { createTestRun, getTestSystems } from "./fixtures/testFactories";

test("the HUD reflects the same inclusive seal boundary as Stage III drain", () => {
	const sys = getTestSystems();
	const state = createTestRun({ hero: { x: 440, y: 408 } });
	const world = new TraitWorld();
	const ink = getInkState(state);
	ink.stage = 3;
	toggleInkSeal(state, sys, []);
	for (const [x, inside, drain] of [
		[504, true, 0.045],
		[520, false, 0.18],
	] as const) {
		state.hero.x = x;
		ink.hpDrainAccum = 0;
		tickInkWorld(state, sys, 1, [], () => false);
		publishHudTraits(world, HUD_ENTITY, state, sys);
		const hud = world.read(HUD_ENTITY, InkStatusTrait);
		assert.equal(hud?.sealActive, true);
		assert.equal(hud?.sealInside, inside);
		assert.ok(Math.abs(ink.hpDrainAccum - drain) < 1e-10);
	}
	toggleInkSeal(state, sys, []);
	publishHudTraits(world, HUD_ENTITY, state, sys);
	const hud = world.read(HUD_ENTITY, InkStatusTrait);
	assert.equal(hud?.sealActive, false);
	assert.equal(hud?.sealInside, false);
});
