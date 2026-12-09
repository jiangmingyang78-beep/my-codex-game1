import assert from "node:assert/strict";
import { test } from "node:test";
import { systemsForArena } from "@/core/systems";
import art from "@/data/adventureRosepineGrosbeak.json";
import { blockedAt, regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("the original pine grosbeak poses use the same feet and a distinct branch nip", () => {
	assert.equal(art.frames.length, 2);
	const [perch, nip] = art.frames;
	for (const frame of art.frames) {
		assert.equal(frame.length, 12);
		for (const row of frame) {
			assert.equal(row.length, 17);
			for (const pixel of row)
				assert.ok(pixel === "." || Object.hasOwn(art.palette, pixel));
		}
	}
	assert.notDeepEqual(perch, nip);
	assert.deepEqual(perch.slice(-2), nip.slice(-2));
});

test("the authored grosbeak tree has adjacent snow and an accessible viewpoint in seeded Adventure maps", () => {
	const [x, y] = art.tree;
	for (const seed of [undefined, 52, 53, 12345]) {
		const { world } = systemsForArena(getTestSystems(), seed);
		const { tiles, widthTiles, tileSize } = world;
		const index = y * widthTiles + x;
		assert.equal(tiles[index], TILE.tree);
		assert.equal(tiles[index + 1], TILE.snow);
		const px = (x + 0.5) * tileSize;
		const py = (y + 0.5) * tileSize;
		assert.equal(regionIdAt(world, px, py), art.region);
		assert.equal(blockedAt(world, {}, 888, 1192, 5), false);
	}
});
