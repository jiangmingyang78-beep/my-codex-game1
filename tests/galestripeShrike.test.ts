import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventureGalestripeShrike.json";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Galestripe Shrike poses have planted feet on the snowstone edge of Ice Gorge", () => {
	const { world } = getTestSystems();
	const [tx, ty] = art.ledge;
	const { tileSize, widthTiles, tiles } = world;
	const cell = ty * widthTiles + tx;
	assert.equal(tiles[cell], TILE.snow);
	assert.equal(tiles[cell - 1], TILE.wall);
	const x = (tx + 0.5) * tileSize;
	const y = (ty + 0.875) * tileSize;
	assert.equal(regionIdAt(world, x, y), art.region);
	assert.equal(blockedAt(world, {}, x + 2 * tileSize, y + tileSize, 5), false);
	assert.equal(art.frames.length, 2);
	assert.notDeepEqual(art.frames[0], art.frames[1]);
	assert.equal(art.frames[0].at(-1), art.frames[1].at(-1));
	for (const frame of art.frames) {
		assert.equal(frame.length, 9);
		for (const row of frame) {
			assert.equal(row.length, 14);
			assert.ok(
				[...row].every((p) => p === "." || Object.hasOwn(art.palette, p)),
			);
		}
	}
	assert.ok(
		Object.values(art.palette).every((color) => /^#[0-9a-f]{6}$/.test(color)),
	);
});
