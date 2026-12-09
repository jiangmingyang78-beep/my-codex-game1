import assert from "node:assert/strict";
import test from "node:test";
import art from "@/data/adventureBrassclawPseudoscorpion.json";
import { TILE } from "@/systems/world/worldTypes";
import { getTestSystems } from "./fixtures/testFactories";

test("the tailless Brassclaw raises its claws beside a valid Outpost lamp", () => {
	const { world } = getTestSystems();
	const [x, y] = art.tile;
	const lamp = world.objects.get(art.lampId);
	assert.equal(lamp?.kind, "mirror_lamp");
	assert.equal(lamp.regionId, "blackened_outpost");
	assert.equal(world.tiles[y * world.widthTiles + x], TILE.floor);
	assert.equal(lamp.x - (x + 0.5) * world.tileSize, world.tileSize);
	assert.equal(lamp.y, (y + 0.5) * world.tileSize);
	assert.ok(
		!world.objectList.some(
			(o) => o.x === (x + 0.5) * world.tileSize && o.y === lamp.y,
		),
	);
	assert.equal(art.frames.length, 2);
	for (const frame of art.frames) {
		assert.equal(frame.length, 9);
		for (const row of frame) {
			assert.equal(row.length, 13);
			assert.ok(
				[...row].every((c) => c === "." || Object.hasOwn(art.palette, c)),
			);
		}
	}
	assert.notDeepEqual(art.frames[0].slice(0, 4), art.frames[1].slice(0, 4));
	assert.deepEqual(art.frames[0].slice(4), art.frames[1].slice(4));
});
