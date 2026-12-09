import assert from "node:assert/strict";
import { test } from "node:test";
import type { GroundLoot } from "@/core/types";
import {
	groundLootDetails,
	pickGroundLoot,
} from "@/game/scenes/adventureGroundLookup";

test("ground loot inspection uses the nearest rendered center without stealing ties", () => {
	const make = (id: string, x: number, count: number): GroundLoot => ({
		id,
		itemId: "berry",
		count,
		x,
		y: 12,
		pickupId: null,
		refusedNotified: false,
	});
	const drops = { a: make("a", 10, 2), b: make("b", 15, 1) };
	const aim = { x: 11, y: 10 };
	assert.deepEqual(pickGroundLoot(drops, aim, 50), {
		key: "loot:a",
		lootId: "a",
	});
	assert.equal(pickGroundLoot(drops, aim, 1), null);
	assert.equal(pickGroundLoot(drops, { x: 25, y: 20 }, 16), null);

	const name = () => "Red Berries";
	assert.deepEqual(groundLootDetails(drops.a, name), {
		title: "Red Berries",
		rows: [["On the ground", "2"]],
	});
	drops.a.count = 1;
	assert.deepEqual(groundLootDetails(drops.a, name)?.rows, [
		["On the ground", "1"],
	]);
	assert.equal(groundLootDetails(undefined, name), null);
});
