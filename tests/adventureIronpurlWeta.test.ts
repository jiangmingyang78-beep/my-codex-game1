import assert from "node:assert/strict";
import { test } from "node:test";
import { systemsForArena } from "@/core/systems";
import art from "@/data/adventureIronpurlWeta.json";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Ironpurl Weta has two valid sprite poses and a stable cliffside trail", () => {
	assert.equal(art.frames.length, 2);
	for (const frame of art.frames) {
		assert.equal(frame.length, 9);
		for (const row of frame) {
			assert.equal(row.length, 15);
			assert.ok(
				[...row].every((c) => c === "." || Object.hasOwn(art.palette, c)),
			);
		}
	}
	assert.notDeepEqual(art.frames[0], art.frames[1]);
	const [tx, ty] = art.ledge;
	for (const seed of [undefined, 52, 53, 12345]) {
		const { world } = systemsForArena(getTestSystems(), seed);
		const pos = ty * world.widthTiles + tx;
		assert.equal(world.tiles[pos], TILE.path);
		assert.equal(world.tiles[pos + 1], TILE.wall);
		const x = (tx - 0.5) * world.tileSize;
		const y = (ty - 0.5) * world.tileSize;
		assert.equal(regionIdAt(world, x, y), art.region);
		assert.equal(blockedAt(world, {}, x, y, 4), false);
	}
});
