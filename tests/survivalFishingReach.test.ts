import assert from "node:assert/strict";
import test from "node:test";
import { FISHING_REACH, point } from "@/survival/config.js";
import { createIceFishingActivity } from "@/survival/iceFishingActivity.js";

function fishingReachFixture() {
	const first = { x: 4, y: 16, dx: -1, dy: 0 };
	const second = { x: 6, y: 16, dx: 1, dy: 0 };
	const player = point(5, 16);
	const survival = {
		seed: 52,
		age: 0,
		myth: {},
		iceFishingLayout: { spots: [first, second] },
	};
	const button = {
		hidden: true, dataset: {}, textContent: "",
		setAttribute() {}, removeAttribute() {},
	};
	const checked: { x: number; y: number }[] = [];
	const blocked = new Set<number>();
	const activity = createIceFishingActivity({
		$: () => button,
		world: Array.from({ length: 32 }, () => Array(50).fill(0)),
		getState: () => ({ survival, player, phase: "play" }),
		actionAt: () => {},
		writeSave: () => true,
		setMessage: () => {},
		getSurvivalRoads: () => new Set(),
		sameTile: (a, b) => a.x === b.x && a.y === b.y,
		clearCombatPath: (_from, to, distance) => {
			assert.equal(distance, Math.hypot(player.x - to.x, player.y - to.y));
			checked.push(to);
			return !blocked.has(to.x);
		},
	});
	activity.initIceFishing(null);
	return {
		first,
		second,
		player,
		survival,
		button,
		checked,
		blocked,
		activity,
	};
}

test("Fishing reuses two fixed centers across 24 HUD frames and keeps path order", () => {
	const { first, second, button, checked, blocked, activity } =
		fishingReachFixture();
	const before = JSON.stringify(activity.getFishingState().fishingSpots);
	const left = point(first.x, first.y);
	const right = point(second.x, second.y);
	blocked.add(left.x);
	for (let i = 0; i < 24; i++) activity.paintFishingAction();
	assert.equal(button.hidden, false);
	assert.deepEqual(
		checked,
		Array.from({ length: 24 }, () => [left, right]).flat(),
	);
	assert.equal(new Set(checked).size, 2);
	assert.equal(activity.nearIceFishingSpot(), second);
	blocked.clear();
	assert.equal(activity.nearIceFishingSpot(), first);
	assert.equal(JSON.stringify(activity.getFishingState().fishingSpots), before);
});

test("Fishing keeps the exact reach limit and uses the new world's centers", () => {
	const { first, player, survival, checked, activity } = fishingReachFixture();
	player.x = point(first.x, first.y).x - FISHING_REACH;
	assert.equal(activity.fishingSpotInReach(first), true);
	player.x -= 0.01;
	assert.equal(activity.fishingSpotInReach(first), false);
	assert.equal(checked.length, 1);

	const newSpot = { x: 10, y: 16, dx: 1, dy: 0 };
	survival.iceFishingLayout = { spots: [newSpot] };
	Object.assign(player, point(newSpot.x, newSpot.y));
	activity.initIceFishing(null);
	assert.equal(activity.nearIceFishingSpot(), newSpot);
	assert.notEqual(checked[1], checked[0]);
	assert.deepEqual(checked[1], point(10, 16));
	assert.equal(activity.fishingSpotInReach({ ...newSpot }), true);
});

test("The fishing HUD reuses the active line's reach check within each step", () => {
  const { first, second, player, button, checked, blocked, activity } =
    fishingReachFixture();
  activity.fishAt(first);
  assert.equal(activity.getFishingState().fishing.phase, "waiting");
  checked.length = 0;
  const left = point(first.x, first.y);
  const right = point(second.x, second.y);

  for (let i = 0; i < 24; i++) activity.updateIceFishing(1 / 60);
  assert.equal(activity.getFishingState().fishing.phase, "waiting");
  assert.equal(button.hidden, false);
  assert.deepEqual(checked, Array.from({ length: 24 }, () => left));

  checked.length = 0;
  blocked.add(left.x);
  activity.updateIceFishing(1 / 60);
  assert.equal(activity.getFishingState().fishing.phase, "idle");
  assert.equal(activity.getFishingState().fishingSpot, null);
  assert.equal(button.hidden, false);
  assert.deepEqual(checked, [left, left, right]);

  player.x += FISHING_REACH * 3;
  activity.updateIceFishing(1 / 60);
  assert.equal(button.hidden, true);
});
