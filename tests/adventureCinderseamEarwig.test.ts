import assert from "node:assert/strict";
import { test } from "node:test";
import { systemsForArena } from "@/core/systems";
import art from "@/data/adventureCinderseamEarwig.json";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Cinderseam Earwig has valid pixel poses and a stable floor/wall seam", () => {
	assert.equal(art.frames.length, 2);
	assert.notDeepEqual(art.frames[0], art.frames[1]);
	for (const frame of art.frames) {
		assert.equal(frame.length, 8);
		for (const row of frame) {
			assert.equal(row.length, 13);
			assert.ok(
				[...row].every((c) => c === "." || Object.hasOwn(art.palette, c)),
			);
		}
	}
	const [tx, ty] = art.seam;
	for (const seed of [undefined, 52, 53, 12345]) {
		const { world } = systemsForArena(getTestSystems(), seed);
		const i = ty * world.widthTiles + tx;
		assert.equal(world.tiles[i], TILE.floor);
		assert.equal(world.tiles[i + 1], TILE.wall);
		const x = (tx - 1.5) * world.tileSize;
		const y = (ty + 0.5) * world.tileSize;
		assert.equal(regionIdAt(world, x, y), art.region);
		assert.equal(blockedAt(world, {}, x, y, 4), false);
	}
});
