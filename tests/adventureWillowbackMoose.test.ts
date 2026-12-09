import assert from "node:assert/strict";
import test from "node:test";
import { systemsForArena } from "@/core/systems";
import art from "@/data/adventureWillowbackMoose.json";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("the moose lowers its head to browse without moving its feet", () => {
	assert.equal(art.frames.length, 2);
	for (const frame of art.frames) {
		assert.equal(frame.length, 22);
		for (const row of frame) {
			assert.equal(row.length, 32);
			assert.ok(
				[...row].every((p) => p === "." || Object.hasOwn(art.palette, p)),
			);
		}
	}
	assert.deepEqual(art.frames[0].slice(18), art.frames[1].slice(18));
	assert.notDeepEqual(art.frames[0], art.frames[1]);
});

test("the Hollow moose's snowbank and viewpoint stay clear across seeds", () => {
	const [tx, ty] = art.bank;
	for (const seed of [undefined, 52, 53, 12345]) {
		const { world } = systemsForArena(getTestSystems(), seed);
		const { tileSize, widthTiles, tiles } = world;
		const cell = ty * widthTiles + tx;
		const x = (tx + 1) * tileSize;
		const y = (ty + 0.75) * tileSize;
		assert.equal(tiles[cell], TILE.snow);
		assert.equal(tiles[cell + 1], TILE.snow);
		assert.equal(tiles[cell + 2], TILE.bog);
		assert.equal(regionIdAt(world, x, y), art.region);
		assert.equal(blockedAt(world, {}, x, y, 5), false);
		assert.equal(blockedAt(world, {}, x - 64, y - 16, 5), false);
		assert.ok(
			world.objectList.every(
				(object) =>
					![tx, tx + 1].includes(Math.floor(object.x / tileSize)) ||
					Math.floor(object.y / tileSize) !== ty,
			),
		);
	}
});
