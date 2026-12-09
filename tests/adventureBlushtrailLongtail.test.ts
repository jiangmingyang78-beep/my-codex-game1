import assert from "node:assert/strict";
import { test } from "node:test";
import { createSystems } from "@/core/systems";
import art from "@/data/adventureBlushtrailLongtail.json";
import { regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";

test("the longtail perches by a walkable Old Mill approach on the authored map", () => {
	const { world } = createSystems();
	const [x, y] = art.perchTree;
	const cell = y * world.widthTiles + x;
	assert.equal(world.tiles[cell], TILE.tree);
	assert.equal(world.tiles[cell + 1], TILE.snow);
	assert.equal(world.tiles[cell + 2 * world.widthTiles], TILE.path);
	assert.equal(
		regionIdAt(world, (x + 0.5) * world.tileSize, (y + 2.5) * world.tileSize),
		"old_mill",
	);
});

test("the longtail's two original poses move the tail without moving the feet", () => {
	for (const pose of art.poses) {
		assert.equal(pose.length, 9);
		for (const row of pose) {
			assert.equal(row.length, 16);
			for (const cell of row) assert.ok(cell === "." || cell in art.palette);
		}
	}
	assert.equal(art.poses[0][7].slice(10), art.poses[1][7].slice(10));
	assert.equal(art.poses[0][8], art.poses[1][8]);
	assert.notEqual(art.poses[0][2][0], art.poses[1][2][0]);
});
