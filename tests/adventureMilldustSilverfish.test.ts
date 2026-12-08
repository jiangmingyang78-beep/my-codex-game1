import assert from "node:assert/strict";
import { test } from "node:test";
import { systemsForArena } from "@/core/systems";
import art from "@/data/adventureMilldustSilverfish.json";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Milldust Silverfish has two 11 by 7 original, indexed poses", () => {
	assert.equal(art.frames.length, 2);
	for (const frame of art.frames) {
		assert.equal(frame.length, 7);
		for (const row of frame) {
			assert.equal(row.length, 11);
			assert.ok(
				[...row].every(
					(pixel) => pixel === "." || Object.hasOwn(art.palette, pixel),
				),
			);
		}
	}
	assert.notDeepEqual(art.frames[0], art.frames[1]);
});

test("Milldust Silverfish has a wood-floor tile against the inside of Old Mill", () => {
	const [tx, ty] = art.tile;
	for (const seed of [undefined, 52, 53, 12345]) {
		const { world } = systemsForArena(getTestSystems(), seed);
		const i = ty * world.widthTiles + tx;
		assert.equal(world.tiles[i], TILE.floor);
		assert.equal(world.tiles[i - 1], TILE.wall);
		const x = (tx + 0.5) * world.tileSize;
		const y = (ty + 0.6) * world.tileSize;
		assert.equal(regionIdAt(world, x, y), art.region);
		assert.equal(blockedAt(world, {}, x, y, 4), false);
	}
});
