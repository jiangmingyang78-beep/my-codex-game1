import assert from "node:assert/strict";
import { SIZE, point } from "@/survival/config";
import { createEcologyPlantSeeding } from "@/survival/ecologyPlantSeeding";
import { createWorldMap } from "@/survival/worldMap";
import {
	createPlantRegistry,
	deserializePlants,
	serializePlants,
	spawnPlant,
	waterPlantAt,
} from "@/systems/survival/plantSystem";
import { createSurvivalChunkStream } from "@/systems/survival/survivalChunkStream";
import {
	CHUNK_SIZE,
	SURVIVAL_BIOMES,
	SURVIVAL_CAMP,
	WORLD_MIN,
	survivalCellKey,
} from "@/systems/survival/survivalBiomes";
import { createSurvivalWorld } from "@/systems/survival/survivalWorldGen";
import { it } from "./fixtures/it";

const instant = () => 0;

it("Prioritizes the current chunk then the facing edge and leaves demand reads synchronous", () => {
	const generated: number[][] = [];
	const stream = createSurvivalChunkStream((x, y) => {
		generated.push([x, y]);
		return { x, y };
	});
	assert.equal(stream.advanceChunkStream(-1, 31, 1, 0, instant), 2);
	assert.deepEqual(generated, [
		[-1, 1],
		[0, 1],
	]);
	const revision = stream.chunkRevision();
	assert.equal(stream.peekChunk(-2, 1), undefined);
	const west = stream.getChunk(-2, 1);
	assert.equal(stream.getChunk(-2, 1), west);
	assert.equal(stream.chunkRevision(), revision + 1);
	assert.equal(stream.advanceChunkStream(-1, 31, -1, 0, instant), 2);
	assert.deepEqual(generated.slice(-2), [
		[-2, 0],
		[-2, 2],
	]);
	assert.equal(generated.filter(([x, y]) => x === -2 && y === 1).length, 1);
});

it("Applies the frame time budget, drops stale windows, and respects map bounds", () => {
	const generated: number[][] = [];
	const stream = createSurvivalChunkStream((x, y) => {
		generated.push([x, y]);
		return { x, y };
	});
	let time = 0;
	assert.equal(
		stream.advanceChunkStream(0, 0, 1, 0, () => (time += 2)),
		1,
	);
	stream.advanceChunkStream(WORLD_MIN, WORLD_MIN, -1, -1, instant);
	assert.equal(stream.peekChunk(0, 0), undefined);
	const min = WORLD_MIN / CHUNK_SIZE;
	while (stream.advanceChunkStream(WORLD_MIN, WORLD_MIN, -1, -1, instant)) {}
	assert.equal(generated.length, 17);
	assert.ok(generated.slice(1).every(([x, y]) => x >= min && y >= min));
});

it("Retains the visible window under cache pressure and regenerates identical terrain on return", () => {
	const world = createSurvivalWorld(42);
	const home = world.getChunk(0, 0);
	while (world.advanceChunkStream(5, 16, 1, 0, instant)) {}
	for (let x = 10; x < 85; x++) world.getChunk(x, 10);
	assert.equal(world.getChunk(0, 0), home);
	assert.equal(world.peekChunk(10, 10), undefined);
	assert.ok(world.peekChunk(84, 10));
	world.advanceChunkStream(-180, 120, 0, 1, instant);
	assert.equal(world.peekChunk(0, 0), undefined);
	const reloaded = world.getChunk(0, 0);
	assert.notEqual(reloaded, home);
	assert.deepEqual(reloaded, home);
});

it("Harvested terrain still reads as dirt after the original chunk is evicted", () => {
	const seededWorld = createSurvivalWorld(42);
	const removedResources = new Set<string>();
	const chunk = seededWorld.getChunk(-4, 3);
	const i = chunk.terrain.findIndex((tile) => tile === 6 || tile === 8);
	assert.ok(i >= 0);
	const x = chunk.x * CHUNK_SIZE + (i % CHUNK_SIZE);
	const y = chunk.y * CHUNK_SIZE + Math.floor(i / CHUNK_SIZE);
	const map = createWorldMap({
		mode: "survival",
		camp: SURVIVAL_CAMP,
		world: [],
		chunks: new Map(),
		removedResources,
		getState: () => ({ survival: { seed: 42 }, seededWorld }),
		ecologyBiome: () => SURVIVAL_BIOMES[0],
		campProjectDone: () => false,
		survivalViews: {},
	});
	assert.equal(map.terrainTile(x, y), chunk.terrain[i]);
	removedResources.add(String(survivalCellKey(x, y)));
	seededWorld.advanceChunkStream(414, -95, 1, 0, instant);
	assert.equal(seededWorld.peekChunk(chunk.x, chunk.y), undefined);
	assert.equal(map.terrainTile(x, y), SURVIVAL_BIOMES[chunk.regions[i]].floor);
	assert.notEqual(seededWorld.peekChunk(chunk.x, chunk.y), chunk);
});

it("Keeps restored plant progress when the ecology initializes after loading", () => {
	const saved = createPlantRegistry();
	spawnPlant(saved, "snow_berry_bush", 4, 14);
	waterPlantAt(saved, 4, 14);
	spawnPlant(saved, "snow_berry_bush", 5, 15, { stage: 2, wild: true });
	const snapshot = serializePlants(saved);
	const plantRegistry = deserializePlants(snapshot);
	const seededWorld = createSurvivalWorld(42);
	const { seedNearbyPlants } = createEcologyPlantSeeding(
		{ getState: () => ({ player: point(5, 16), plantRegistry, seededWorld }) },
		{},
		() => false,
	);

	seedNearbyPlants();

	assert.deepEqual(serializePlants(plantRegistry), snapshot);
});

it("Crossing a chunk boundary evicts only distant pristine wild plants", () => {
	const plantRegistry = createPlantRegistry();
	const seededWorld = createSurvivalWorld(42);
	const player = point(15, 16);
	let obstacleVersion = 0;
	const { seedNearbyPlants } = createEcologyPlantSeeding(
		{
			getState: () => ({ player, plantRegistry, seededWorld }),
			incrementObstacleVersion: () => obstacleVersion++,
		},
		{},
		() => false,
	);
	seedNearbyPlants();

	const cultivated = spawnPlant(plantRegistry, "snow_berry_bush", -18, 16);
	const regrowing = spawnPlant(plantRegistry, "snow_berry_bush", -19, 16, {
		stage: 1,
		wild: true,
	});
	const nearby = spawnPlant(plantRegistry, "frost_pine", -16, 16, {
		stage: 2,
		wild: true,
	});
	const evicted = spawnPlant(plantRegistry, "frost_pine", -17, 16, {
		stage: 2,
		wild: true,
	});
	assert.ok(cultivated && regrowing && nearby && evicted);

	player.x += SIZE;
	seedNearbyPlants();

	for (const plant of [cultivated, regrowing, nearby]) {
		assert.equal(plantRegistry.get(plant.key), plant);
	}
	assert.equal(plantRegistry.has(evicted.key), false);
	assert.equal(obstacleVersion, 1);
});
