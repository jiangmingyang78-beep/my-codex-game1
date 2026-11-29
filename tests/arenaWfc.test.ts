import assert from "node:assert/strict";
import test from "node:test";
import { createRun } from "@/core/run";
import { loadRun, saveRun } from "@/core/save";
import { getSystems, systemsForArena } from "@/core/systems";
import { opaqueAt, solidAt } from "@/systems/world/collision";
import { solveArena } from "@/systems/world/arenaWfc";
import { generateWorld } from "@/systems/world/worldGen";
import { TILE } from "@/systems/world/worldTypes";
import { createMemoryStorage } from "./fixtures/testFactories";

function adjacent(i: number, w: number, h: number) {
	return [
		i % w ? i - 1 : -1,
		i % w < w - 1 ? i + 1 : -1,
		i >= w ? i - w : -1,
		i < w * (h - 1) ? i + w : -1,
	].filter((n) => n !== -1);
}

function reachable(
	w: number,
	h: number,
	start: number,
	passable: (i: number) => boolean,
) {
	const seen = new Set([start]);
	for (const i of seen)
		for (const n of adjacent(i, w, h)) if (passable(n)) seen.add(n);
	return seen;
}

test("WFC produces legal seeded ice lanes, chainable barrels, and connected cover layouts", () => {
	const w = 7;
	const h = 5;
	const reserved = new Set([9, 12, 25]);
	const layouts = new Set<string>();
	for (let seed = 0; seed < 80; seed++) {
		const blocks = solveArena(w, h, seed, reserved);
		assert.ok(blocks);
		assert.deepEqual(blocks, solveArena(w, h, seed, reserved));
		layouts.add(blocks.join(","));
		const ice: number[] = [];
		const barrels: number[] = [];
		let pillars = 0;
		for (const [i, block] of blocks.entries()) {
			if (
				reserved.has(i) ||
				i < w ||
				i >= w * (h - 1) ||
				i % w === 0 ||
				i % w === w - 1
			)
				assert.equal(block, "empty");
			const neighbors = adjacent(i, w, h);
			if (block === "oil_barrel") {
				assert.ok(neighbors.some((n) => blocks[n] === "ice_bridge"));
				barrels.push(i);
			}
			if (block === "stone_pillar") {
				assert.ok(neighbors.every((n) => blocks[n] !== "stone_pillar"));
				pillars++;
			}
			if (block === "ice_bridge") ice.push(i);
		}
		assert.ok(barrels.length >= 2 && barrels.length <= 3);
		assert.ok(
			barrels.some((i) =>
				adjacent(i, w, h).some((n) => blocks[n] === "oil_barrel"),
			),
		);
		assert.ok(ice.length >= 2 && pillars >= 1 && pillars <= 3);
		assert.ok(
			ice.every((i) => i % w === ice[0] % w) ||
				ice.every((i) => Math.floor(i / w) === Math.floor(ice[0] / w)),
		);
		assert.equal(
			reachable(w, h, ice[0], (i) => blocks[i] === "ice_bridge").size,
			ice.length,
		);
		assert.equal(
			reachable(w, h, 0, (i) => blocks[i] !== "stone_pillar").size,
			w * h - pillars,
		);
	}
	assert.ok(layouts.size > 10);
	assert.equal(solveArena(3, 3, 42), null);
});

test("Adventure stamps preserve roads, landmarks, and reachability with the established gates", () => {
	const { data, world: base } = getSystems();
	const { widthTiles: w, heightTiles: h, tileSize } = base;
	const changes = Object.fromEntries(
		[...base.gateTiles.values()].map((id) => [id, { opened: true }]),
	);
	const tileOf = ({ x, y }: { x: number; y: number }) =>
		Math.floor(y / tileSize) * w + Math.floor(x / tileSize);
	const flood = (world: typeof base) =>
		reachable(
			w,
			h,
			tileOf(world.heroStart),
			(i) => !solidAt(world, changes, i % w, Math.floor(i / w)),
		);
	const baseline = flood(base);
	for (const seed of [0, 1, 17, 42, 2026]) {
		const world = generateWorld(data, undefined, undefined, seed);
		assert.ok(
			world.arena && world.arena.ice.size >= 2 && world.arena.pillars.size >= 1,
		);
		const barrels = world.objectList.filter((o) => o.kind === "oil_barrel");
		assert.ok(
			barrels.length >= 2 && barrels.every((o) => o.regionId === "ice_gorge"),
		);
		assert.deepEqual(world.gateTiles, base.gateTiles);
		assert.deepEqual(world.spawns, base.spawns);
		const seen = flood(world);
		const pillars = world.arena.pillars;
		for (const i of baseline) assert.equal(seen.has(i), !pillars.has(i));
		for (const i of pillars)
			assert.ok(opaqueAt(world, changes, i % w, Math.floor(i / w)));
		for (const [i, tile] of base.tiles.entries())
			if (tile === TILE.path || tile === TILE.door)
				assert.equal(world.tiles[i], tile);
		for (const point of [
			...base.objectList,
			...base.spawns.values(),
			base.heroStart,
		])
			assert.equal(world.tiles[tileOf(point)], base.tiles[tileOf(point)]);
	}
});

test("new runs resolve the same battlefield before validating a save, and v4 legacy runs retain the base map", () => {
	const base = getSystems();
	const run = createRun({ seed: 42 });
	assert.equal(run.arenaSeed, 42);
	const arena = systemsForArena(base, run.arenaSeed);
	const world = arena.world;
	const barrel = world.objectList.find(
		(object) => object.kind === "oil_barrel",
	)!;
	run.changesByObjectId[barrel.id] = { opened: true };
	const i = [...world.arena!.ice][0];
	const tx = i % world.widthTiles;
	const ty = Math.floor(i / world.widthTiles);
	run.elements.blastGround(tx, ty, true, []);
	run.hero.x = (tx + 0.5) * world.tileSize;
	run.hero.y = (ty + 0.5) * world.tileSize;
	const storage = createMemoryStorage();
	assert.ok(saveRun(storage, run, arena).ok);
	const saved = loadRun(storage, base).snapshot!;
	assert.equal(saved.arenaSeed, 42);
	assert.deepEqual(saved.changesByObjectId[barrel.id], { opened: true });
	assert.equal(saved.elements.surfaceAt(tx, ty, true), "water");
	assert.deepEqual([saved.hero.x, saved.hero.y], [run.hero.x, run.hero.y]);
	assert.equal(systemsForArena(base, saved.arenaSeed).world, world);

	const legacy = createRun({ systems: base, seed: 42 });
	assert.equal(legacy.arenaSeed, undefined);
	assert.ok(saveRun(storage, legacy, base).ok);
	assert.equal(loadRun(storage, arena).snapshot?.arenaSeed, undefined);
	assert.equal(systemsForArena(arena, undefined).world, base.world);
});
