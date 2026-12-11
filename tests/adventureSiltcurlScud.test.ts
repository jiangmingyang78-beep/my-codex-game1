import assert from "node:assert/strict";
import { test } from "node:test";
import { systemsForArena } from "@/core/systems";
import art from "@/data/adventureSiltcurlScud.json";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Siltcurl Scud has two different indexed 13 by 9 poses", () => {
	assert.equal(art.frames.length, 2);
	for (const pose of art.frames) {
		assert.equal(pose.length, 9);
		for (const row of pose) {
			assert.equal(row.length, 13);
			assert.ok(
				[...row].every((c) => c === "." || Object.hasOwn(art.palette, c)),
			);
		}
	}
	assert.notDeepEqual(art.frames[0], art.frames[1]);
});

test("The Scud has stable shore ice and a walkable viewing point", () => {
	const [x, y] = art.ice;
	for (const seed of [undefined, 52, 53, 12345]) {
		const { world } = systemsForArena(getTestSystems(), seed);
		const i = y * world.widthTiles + x;
		assert.equal(world.tiles[i], TILE.ice);
		assert.equal(world.tiles[i + 1], TILE.ice);
		const hx = (x + 0.5) * world.tileSize;
		const hy = (y + 2.5) * world.tileSize;
		assert.equal(regionIdAt(world, hx, hy), art.region);
		assert.equal(blockedAt(world, {}, hx, hy, 4), false);
	}
});
