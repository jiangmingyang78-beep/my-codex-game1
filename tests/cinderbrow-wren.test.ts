import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventureCinderbrowWren.json";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Cinderbrow Wren has original indexed 13×10 frames and a snow perch east of the cottage", () => {
	const { world } = getTestSystems();
	const [x, y] = art.tile;
	assert.equal(world.tiles[y * world.widthTiles + x], TILE.snow);
	assert.ok(x * world.tileSize > world.campfire.x + 40);
	assert.equal(art.frames.length, 2);
	for (const frame of art.frames) {
		assert.equal(frame.length, 10);
		assert.ok(frame.every((row) => row.length === 13));
		assert.ok(
			[...frame.join("")].every(
				(p) => p === "." || Object.hasOwn(art.palette, p),
			),
		);
	}
	assert.notDeepEqual(art.frames[0], art.frames[1]);
});
