import assert from "node:assert/strict";
import { test } from "node:test";
import { createSystems } from "@/core/systems";
import art from "@/data/adventurePinecacheNutcracker.json";
import { regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";

test("the nutcracker caches on real snow beside a pine and a brook trail", () => {
	const { world } = createSystems();
	const { tileX: x, tileY: y } = art;
	const cell = y * world.widthTiles + x;
	assert.equal(world.tiles[cell], TILE.snow);
	assert.equal(world.tiles[cell + 1], TILE.tree);
	assert.equal(world.tiles[cell - 2 * world.widthTiles], TILE.path);
	assert.equal(
		regionIdAt(world, (x + 0.5) * world.tileSize, (y - 1.5) * world.tileSize),
		"frozen_brook",
	);
});

test("both original nutcracker poses fit one tile and keep their feet aligned", () => {
	for (const pose of [art.alert, art.cache]) {
		assert.equal(pose.length, 9);
		for (const row of pose) {
			assert.equal(row.length, 14);
			for (const pixel of row) assert.ok(pixel === "." || pixel in art.palette);
		}
	}
	assert.equal(art.alert.at(-1), art.cache.at(-1));
	assert.equal(
		art.alert.some((row) => row.includes("A")),
		false,
	);
	assert.equal(
		art.cache.some((row) => row.includes("A")),
		true,
	);
});
