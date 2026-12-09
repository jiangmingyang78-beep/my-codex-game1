import assert from "node:assert/strict";
import test from "node:test";
import { systemsForArena } from "@/core/systems";
import art from "@/data/adventureCinderglassRockDove.json";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("the rock dove pecks without moving its feet", () => {
	assert.equal(art.frames.length, 2);
	for (const frame of art.frames) {
		assert.equal(frame.length, 10);
		for (const row of frame) {
			assert.equal(row.length, 17);
			assert.ok(
				[...row].every((p) => p === "." || Object.hasOwn(art.palette, p)),
			);
		}
	}
	assert.equal(art.frames[0][9], art.frames[1][9]);
	assert.notDeepEqual(art.frames[0], art.frames[1]);
});

test("the Outpost rock dove's stone ledge and camera position stay clear across seeds", () => {
	const [tx, ty] = art.ledge;
	for (const seed of [undefined, 52, 53, 12345]) {
		const { world } = systemsForArena(getTestSystems(), seed);
		const { tileSize, widthTiles, tiles } = world;
		const cell = ty * widthTiles + tx;
		const x = (tx + 0.5) * tileSize;
		const y = (ty + 0.75) * tileSize;
		assert.equal(tiles[cell], TILE.floor);
		assert.equal(tiles[cell - 1], TILE.wall);
		assert.equal(regionIdAt(world, x, y), art.region);
		assert.equal(blockedAt(world, {}, x, y, 5), false);
		assert.equal(blockedAt(world, {}, x + 48, y - 20, 5), false);
		assert.ok(
			world.objectList.every(
				(object) =>
					Math.floor(object.x / tileSize) !== tx ||
					Math.floor(object.y / tileSize) !== ty,
			),
		);
	}
});
