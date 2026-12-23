import assert from "node:assert/strict";
import test from "node:test";
import { prepareBrook } from "@/adapters/frozenBrook";
import { pastAdapter, readPast } from "@/adapters/pastAdapter";
import { createRun } from "@/core/run";
import { encodeRun } from "@/core/runArchive";
import { getSystems } from "@/core/systems";
import { moveHero, getDashCooldownState } from "@/systems/movement";
import { interact, nearestInteractable } from "@/systems/world/interact";
import { evaluateRegionModifiers } from "@/systems/world/regionModifiers";

const sys = getSystems();
const target = { era: "past", kind: "hero", heroId: "lin_tinder" } as const;
function land(boots = false) {
	const run = createRun({ systems: sys, seed: 12, heroId: target.heroId });
	if (boots) run.inventory.iron_boots = 1;
	run.hero.hp = 4;
	const raw = encodeRun(run, 12345, true);
	const candidate = prepareBrook(raw, target);
	pastAdapter.inspect(candidate, target);
	const landed = readPast(candidate);
	assert.equal(landed.regionId, "frozen_brook");
	assert.equal(landed.hero.hp, 4);
	assert.deepEqual(landed.inventory, readPast(raw).inventory);
	assert.equal(readPast(raw).regionId, "camp_edge");
	return landed;
}

test("The cart is a native story interaction, not an automatic camp reward", () => {
	const state = land();
	assert.equal(nearestInteractable(state, sys)?.id, "brook_clawed_cart");
	const before = structuredClone(state.inventory);
	const notice = interact(state, sys).events.find(
		(e) => e.payload.objectId === "brook_clawed_cart",
	);
	assert.match(String(notice?.payload.message), /Frozen claw marks/);
	assert.deepEqual(state.inventory, before);
});

test("Reject damaged checkpoints and a different hero without replacing a run", () => {
	assert.throws(() => prepareBrook("{", target));
	const raw = pastAdapter.create(target);
	assert.throws(
		() => prepareBrook(raw, { ...target, heroId: "gale_smith" }),
		/unavailable/,
	);
	assert.equal(readPast(raw).heroId, target.heroId);
});

test("Releasing movement on Brook ice coasts with either loadout, while the road stops", () => {
	function measure(boots: boolean) {
		const state = land(boots);
		const tick = 1 / 60;
		moveHero(state, sys, { moveX: -1, moveY: 0 }, tick);
		const road = state.hero.x;
		moveHero(state, sys, { moveX: 0, moveY: 0 }, tick);
		assert.equal(state.hero.x, road);
		state.hero.x = state.hero.y = 60.5 * sys.world.tileSize;
		assert.equal(evaluateRegionModifiers(state, sys).slipperyDrag, 4.2);
		const start = state.hero.x;
		for (let i = 0; i < 10; i++)
			moveHero(state, sys, { moveX: 1, moveY: 0 }, tick);
		const released = state.hero.x;
		moveHero(state, sys, { moveX: 0, moveY: 0 }, tick);
		assert.ok(state.hero.x > released && released > start);
		return {
			distance: released - start,
			cooldown: getDashCooldownState(state, sys).maxSec,
		};
	}
	const bare = measure(false),
		equipped = measure(true);
	assert.ok(Math.abs(equipped.distance / bare.distance - 1.1) < 1e-6);
	assert.ok(Math.abs(bare.cooldown - equipped.cooldown - 0.35) < 1e-6);
});
