import assert from "node:assert/strict";
import { test } from "node:test";
import art from "@/data/adventureRimecrestKestrel.json";
import { regionIdAt } from "@/systems/world/collision";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("Rimecrest Kestrel has distinct indexed poses on the south face of Ice Gorge's ledge", () => {
	const { world } = getTestSystems();
	const [x, y] = art.ledge;
	const i = y * world.widthTiles + x;
	assert.equal(world.tiles[i], TILE.wall);
	assert.equal(world.tiles[i + world.widthTiles], TILE.snow);
	assert.equal(
		regionIdAt(world, (x + 0.5) * world.tileSize, (y + 0.75) * world.tileSize),
		art.region,
	);
	assert.equal(art.frames.length, 2);
	assert.notDeepEqual(art.frames[0], art.frames[1]);
	for (const pose of art.frames) {
		assert.equal(pose.length, art.height);
		for (const row of pose) {
			assert.equal(row.length, art.width);
			assert.ok(
				[...row].every(
					(pixel) => pixel === "." || Object.hasOwn(art.palette, pixel),
				),
			);
		}
	}
});
