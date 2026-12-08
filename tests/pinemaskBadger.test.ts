import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventurePinemaskBadger.json";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Pinemask Badger poses have planted feet on the dry Hollow ledge", () => {
	const { world } = getTestSystems();
	const [tx, ty] = art.ledge;
	const { tileSize, widthTiles, tiles } = world;
	const cell = ty * widthTiles + tx;
	assert.equal(tiles[cell], TILE.snow);
	assert.equal(tiles[cell + 2], TILE.bog);
	const x = (tx + 0.625) * tileSize;
	const y = (ty + 0.875) * tileSize;
	assert.equal(regionIdAt(world, x, y), art.region);
	assert.equal(blockedAt(world, {}, x - 2 * tileSize, y, 5), false);
	assert.equal(art.frames.length, 2);
	assert.notDeepEqual(art.frames[0], art.frames[1]);
	assert.equal(art.frames[0].at(-1), art.frames[1].at(-1));
	for (const frame of art.frames) {
		assert.equal(frame.length, 9);
		for (const row of frame) {
			assert.equal(row.length, 19);
			assert.ok(
				[...row].every((p) => p === "." || Object.hasOwn(art.palette, p)),
			);
		}
	}
	assert.ok(
		Object.values(art.palette).every((color) => /^#[0-9a-f]{6}$/.test(color)),
	);
});
