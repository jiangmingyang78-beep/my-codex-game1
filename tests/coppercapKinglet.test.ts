import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventureCoppercapKinglet.json";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Coppercap Kinglet has two original poses beside an Old Mill pine", () => {
	const { world } = getTestSystems();
	const [tx, ty] = art.tree;
	const { tileSize, widthTiles, tiles } = world;
	const cell = ty * widthTiles + tx;
	assert.equal(tiles[cell], TILE.tree);
	assert.equal(tiles[cell + 1], TILE.snow);
	const x = (tx + 1.375) * tileSize;
	const y = (ty + 0.75) * tileSize;
	assert.equal(regionIdAt(world, x, y), art.region);
	assert.equal(blockedAt(world, {}, x + tileSize, y + tileSize, 5), false);
	assert.equal(art.frames.length, 2);
	assert.notDeepEqual(art.frames[0], art.frames[1]);
	assert.notEqual(art.frames[0].at(-1), art.frames[1].at(-1));
	for (const frame of art.frames) {
		assert.equal(frame.length, 8);
		for (const row of frame) {
			assert.equal(row.length, 12);
			assert.ok(
				[...row].every((p) => p === "." || Object.hasOwn(art.palette, p)),
			);
		}
	}
	assert.ok(
		Object.values(art.palette).every((color) => /^#[0-9a-f]{6}$/.test(color)),
	);
});
