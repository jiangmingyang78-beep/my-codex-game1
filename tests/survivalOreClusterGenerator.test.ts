import assert from "node:assert/strict";
import { test } from "node:test";
import {
	DEFAULT_DENSITY_CONFIG,
	type DensityFieldConfig,
	DensityFieldEnhancer,
} from "@/systems/survival/densityEnhancer";
import { OreClusterGenerator } from "@/systems/survival/oreClusterGenerator";
import {
	CHUNK_SIZE,
	SURVIVAL_BIOMES,
	WORLD_MAX,
	WORLD_MIN,
} from "@/systems/survival/survivalBiomes";

const biomes = [SURVIVAL_BIOMES[0]];

function generatorWithOffsets(
	offsets: Array<[number, number]>,
	isCenter = (_x: number, _y: number) => true,
	{ seed = 42, config }: { seed?: number; config?: DensityFieldConfig } = {},
) {
	class FixedDensity extends DensityFieldEnhancer {
		override isOreClusterCenter(x: number, y: number) {
			return isCenter(x, y);
		}

		override getClusterSize() {
			return offsets.length;
		}

		override getClusterMemberOffsets(
			_seed: number,
			_size: number,
			index: number,
		) {
			return offsets[index];
		}
	}

	return new OreClusterGenerator(seed, new FixedDensity(seed, config));
}

test("ore clusters retain members on either side of the world origin", () => {
	const generator = generatorWithOffsets([
		[0, 0],
		[2, 0],
		[0, 2],
	]);
	const { clusters } = generator.generateClustersInChunk(-1, -1, biomes, 1, 1);
	assert.deepEqual(
		clusters[0].memberPositions.map(({ x, y }) => [x, y]),
		[
			[-1, -1],
			[1, -1],
			[-1, 1],
		],
	);
});

test("ore clusters use the inclusive minimum and exclusive maximum world bounds on both axes", () => {
	const generator = generatorWithOffsets([
		[0, 0],
		[-1, 0],
		[0, -1],
		[1, 0],
		[0, 1],
	]);
	const membersAt = (edge: number) =>
		generator
			.generateClustersInChunk(edge, edge, biomes, 1, 1)
			.clusters[0].memberPositions.map(({ x, y }) => [x, y]);
	const lastTile = WORLD_MAX - 1;

	assert.deepEqual(membersAt(WORLD_MIN), [
		[WORLD_MIN, WORLD_MIN],
		[WORLD_MIN + 1, WORLD_MIN],
		[WORLD_MIN, WORLD_MIN + 1],
	]);
	assert.deepEqual(membersAt(lastTile), [
		[lastTile, lastTile],
		[lastTile - 1, lastTile],
		[lastTile, lastTile - 1],
	]);
});

test("ore cluster IDs stay unique and stable across separate or reordered chunks", () => {
	const generator = generatorWithOffsets(
		[
			[0, 0],
			[1, 0],
		],
		(x, y) => y === 0 && (x === CHUNK_SIZE - 1 || x === CHUNK_SIZE),
	);
	const west = generator.generateClustersInChunk(0, 0, biomes).clusters;
	const east = generator.generateClustersInChunk(1, 0, biomes).clusters;
	const convert = (clusters: typeof west) =>
		OreClusterGenerator.convertClustersToWorldObjects(clusters, 16);
	const westObjects = convert(west);
	const eastObjects = convert(east);

	assert.equal(westObjects[1].x, eastObjects[0].x);
	assert.equal(westObjects[1].y, eastObjects[0].y);
	const allObjects = [...westObjects, ...eastObjects];
	assert.equal(new Set(allObjects.map(({ id }) => id)).size, allObjects.length);
	assert.deepEqual(convert([...west, ...east]), allObjects);
	assert.deepEqual(convert([...east, ...west]), [
		...eastObjects,
		...westObjects,
	]);
});

test("default ore density creates clusters in real biomes and respects rock availability", () => {
	const seed = 42;
	const generator = new OreClusterGenerator(
		seed,
		new DensityFieldEnhancer(seed),
	);
	const biome = SURVIVAL_BIOMES[3];
	const sample = (rock: number) =>
		generator.generateClustersInChunk(6, 0, [{ ...biome, rock }]);
	const result = sample(biome.rock);
	assert.ok(result.clusters.length > 0);
	assert.deepEqual(sample(0), { clusters: [], rubbleHints: [] });
	assert.deepEqual(sample(biome.rock), result);
});

test("ore clusters draw among biome veins using the configured tier weights", () => {
	const mixed = { ...SURVIVAL_BIOMES[8], veins: ["iron", "frostOre"] };
	const oreFor = (seed: number) => {
		const generator = generatorWithOffsets([[0, 0]], undefined, { seed });
		return generator.generateClustersInChunk(200, 200, [mixed], 1, 1)
			.clusters[0].oreType;
	};

	// At tier 5, iron weighs 2.5 and Frost Ore weighs 3. These seeds draw
	// 0.3096 and 0.4648, on opposite sides of the weighted 2.5 / 5.5 cutoff.
	assert.equal(oreFor(1), "iron");
	assert.equal(oreFor(38), "frostOre");
	const generator = generatorWithOffsets([[0, 0]]);
	assert.deepEqual(
		generator.generateClustersInChunk(
			200,
			200,
			[{ ...mixed, veins: [] }],
			1,
			1,
		),
		{ clusters: [], rubbleHints: [] },
	);
});

test("rubble hint chance and radius come from the density configuration", () => {
	const sample = (edgeRubbleWeight: number, visualHintRadius: number) => {
		const generator = generatorWithOffsets([[0, 0]], undefined, {
			config: { ...DEFAULT_DENSITY_CONFIG, edgeRubbleWeight, visualHintRadius },
		});
		return generator.generateClustersInChunk(0, 0, biomes, 1, 1);
	};
	const disabled = sample(0, 1);
	const near = sample(1, 1);
	const far = sample(1, 4);
	assert.deepEqual(disabled.rubbleHints, []);
	assert.deepEqual(near.clusters, disabled.clusters);
	assert.equal(near.rubbleHints.length, 8);
	assert.ok(
		near.rubbleHints.every(
			({ x, y }) => Math.max(Math.abs(x), Math.abs(y)) === 1,
		),
	);
	assert.equal(far.rubbleHints.length, 8);
	assert.ok(far.rubbleHints.some(({ x, y }) => x === 4 && y === 0));
});

test("rubble hints respect both world edges and retain in-bounds negative cells", () => {
	const generator = generatorWithOffsets([[0, 0]], undefined, {
		config: {
			...DEFAULT_DENSITY_CONFIG,
			edgeRubbleWeight: 1,
			visualHintRadius: 2,
		},
	});
	const hintsAt = (edge: number) =>
		generator.generateClustersInChunk(edge, edge, biomes, 1, 1).rubbleHints;
	const last = WORLD_MAX - 1;
	assert.deepEqual(hintsAt(WORLD_MIN), [
		{ x: WORLD_MIN + 2, y: WORLD_MIN },
		{ x: WORLD_MIN + 1, y: WORLD_MIN + 1 },
		{ x: WORLD_MIN, y: WORLD_MIN + 2 },
	]);
	assert.deepEqual(hintsAt(last), [
		{ x: last - 2, y: last },
		{ x: last - 1, y: last - 1 },
		{ x: last, y: last - 2 },
	]);
});

test("adjacent ore clusters report each rubble hint cell once per result", () => {
	const generator = generatorWithOffsets([[0, 0]], (x) => x === 1 || x === 3, {
		config: {
			...DEFAULT_DENSITY_CONFIG,
			edgeRubbleWeight: 1,
			visualHintRadius: 2,
		},
	});
	const { clusters, rubbleHints } = generator.generateClustersInChunk(
		0,
		0,
		biomes,
		4,
		1,
	);
	assert.equal(clusters.length, 2);
	assert.equal(rubbleHints.length, 14);
	assert.equal(rubbleHints.filter(({ x, y }) => x === 2 && y === 1).length, 1);
	assert.equal(
		new Set(rubbleHints.map(({ x, y }) => `${x},${y}`)).size,
		rubbleHints.length,
	);
});
