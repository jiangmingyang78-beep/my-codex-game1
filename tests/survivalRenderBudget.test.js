import assert from "node:assert/strict";
import test from "node:test";
import { createSurvivalShoreArt } from "@/game/textures/survivalShoreArt.ts";
import { hash } from "@/survival/config.js";
import {
	COAL_VEIN,
	SURVIVAL_BIOMES as biomes,
} from "@/systems/survival/survivalBiomes.ts";

function makeCanvas(width = 16, height = 16) {
	const calls = [];
	const ctx = {
		globalAlpha: 1,
		globalCompositeOperation: "source-over",
		filter: "none",
		shadowBlur: 0,
		shadowOffsetX: 0,
		shadowOffsetY: 0,
		calls,
		drawImage: (...args) => calls.push(args),
		fillRect() {},
		save() {},
		restore() {},
		clearRect() {},
		translate() {},
		transform() {},
		scale() {},
		putImageData() {},
		getImageData: (_x, _y, w, h) => ({
			data: new Uint8ClampedArray(w * h * 4),
		}),
	};
	return {
		width,
		height,
		getContext: () => ctx,
		toDataURL: () => "data:image/png;base64,",
	};
}

function installCanvas() {
	const prior = Object.getOwnPropertyDescriptor(globalThis, "document");
	Object.defineProperty(globalThis, "document", {
		configurable: true,
		value: { createElement: () => makeCanvas() },
	});
	return () => {
		if (prior) Object.defineProperty(globalThis, "document", prior);
		else Reflect.deleteProperty(globalThis, "document");
	};
}

test("shore stamps preserve edge and corner order, and repeated draws reuse the image", () => {
	const draw = createSurvivalShoreArt(() => makeCanvas(), makeCanvas);
	const bank = { water: 3, diagonal: 4, ice: 0, open: 15 };
	const baked = makeCanvas().getContext();
	const separate = makeCanvas().getContext();
	separate.globalAlpha = 0.5;
	draw(separate, 8, 6, 1, bank, 0, biomes[1], 1);
	draw(baked, 8, 6, 1, bank, 0, biomes[1], 1);
	assert.equal(separate.calls.length, 4);
	assert.equal(baked.calls.length, 1);
	const image = baked.calls[0][0];
	assert.deepEqual(
		image.getContext().calls.map(([src]) => src),
		separate.calls.map(([src]) => src),
	);
	assert.deepEqual(baked.calls[0].slice(1), [8, 6]);
	draw(baked, 20, -5, 1, bank, 3, biomes[1], 3);
	assert.equal(baked.calls[1][0], image);
});

test("only completely clipped water and shores are skipped; partial edge tiles still draw", async () => {
	const restore = installCanvas();
	try {
		const { createRendererTerrain } = await import(
			"@/survival/rendererTerrain.js"
		);
		const ctx = makeCanvas().getContext();
		const water = {};
		const shores = [];
		const camera = { x: 0, y: 0 };
		const state = { mode: "adventure", camera, tick: 1 };
		const helpers = {
			drawShores: (_ctx, x, y, type) => shores.push([x, y, type]),
			groundTexture: () => ({}),
			waterTexture: () => water,
			edgeInfo: () => ({ dith: [null, null, null, null] }),
		};
		const renderer = createRendererTerrain(
			{
				ctx,
				terrainTile: (x) => (x <= 0 ? 5 : 3),
				biomeAt: () => undefined,
				containsTile: (x, y) => y === 0 && x >= -1 && x <= 1,
				getState: () => state,
				getTerrainHelpers: () => helpers,
				getNaturalHits: () => new Map(),
				wildPlantAt: () => null,
			},
			{},
		);
		renderer.tiles();
		assert.deepEqual(shores, [
			[0, 0, 5],
			[16, 0, 3],
		]);
		camera.x = -2;
		shores.length = 0;
		ctx.calls.length = 0;
		renderer.tiles();
		assert.deepEqual(shores, [
			[-16, 0, 5],
			[0, 0, 5],
			[16, 0, 3],
		]);
		assert.deepEqual(
			ctx.calls.filter(([image]) => image === water).map(([, x]) => x),
			[-16, 0],
		);
	} finally {
		restore();
	}
});

test("cached tufts keep positions and color but update their wind-driven lean", async () => {
	const restore = installCanvas();
	try {
		const { createRendererTerrain } = await import(
			"@/survival/rendererTerrain.js"
		);
		const { tone } = await import("@/survival/terrainSprites.js");
		const tx = Array.from({ length: 20 }, (_, i) => i).find(
			(x) => hash(x, 0, 41) > 0.38,
		);
		assert.notEqual(tx, undefined);
		let reads = 0;
		let wind = 0;
		const color = "#345678";
		const biome = {
			floor: 1,
			land: "#223344",
			get detail() {
				reads++;
				return color;
			},
		};
		const sprites = [];
		const ctx = makeCanvas().getContext();
		const renderer = createRendererTerrain(
			{
				ctx,
				terrainTile: () => 1,
				biomeAt: () => biome,
				containsTile: (x, y) => x === tx && y === 0,
				getState: () => ({
					mode: "survival",
					camera: { x: 0, y: 0 },
					tick: 1,
					seededWorld: world,
					survival,
					weatherMods: {},
					frameDt: 0,
					phase: "play",
				}),
				getTerrainHelpers: () => ({
					drawShores() {},
					groundTexture: () => ({}),
					edgeInfo: () => ({ dith: [null, null, null, null] }),
					getFoliage: () => null,
					tuftSprite: (tint, lean) => ({ tint, lean }),
				}),
				windAt: () => wind,
				getNaturalHits: () => new Map(),
				wildPlantAt: () => null,
				terrainCacheEnabled: true,
			},
			{ rect() {} },
		);
		const world = {};
		const survival = { removed: [] };
		renderer.tiles();
		const firstReads = reads;
		sprites.push(ctx.calls.at(-1));
		wind = 2;
		renderer.tiles();
		sprites.push(ctx.calls.at(-1));
		const tint = hash(tx, 0, 44) > 0.5 ? tone(color, 0.12) : color;
		const x = tx * 16 + Math.floor(hash(tx, 0, 42) * 9) - 3;
		const y = Math.floor(hash(tx, 0, 43) * 6) + 3;
		assert.deepEqual(sprites, [
			[{ tint, lean: 0 }, x, y],
			[{ tint, lean: 2 }, x, y],
		]);
		assert.equal(reads, firstReads);
	} finally {
		restore();
	}
});

test("ecology plant lookup reads the current registry without reading the day phase", async () => {
	const restore = installCanvas();
	try {
		const { wireSurvivalEcology } = await import(
			"@/survival/survivalEntryEcology.js"
		);
		let phaseReads = 0;
		const run = {
			get dailyClock() {
				phaseReads++;
				return { dawnEnd: 8, duskStart: 40, nightStart: 56 };
			},
			DAY_SECONDS: 100,
			survival: { age: 10 },
			plantRegistry: new Map(),
			terrainContent: {
				0: { id: "tree" },
				6: { id: "rock" },
				[COAL_VEIN]: { id: "coal" },
			},
			defineContentGroup: (_group, defs) =>
				Object.fromEntries(
					Object.entries(defs).map(([key, def]) => [
						key,
						{ ...def, contentId: key, name: key },
					]),
				),
		};
		wireSurvivalEcology(run);
		for (let i = 0; i < 30; i++)
			assert.equal(run.cultivatedAt(3, 5), undefined);
		const plant = { id: "wheat" };
		run.plantRegistry = new Map([["3,5", plant]]);
		assert.equal(run.cultivatedAt(3, 5), plant);
		assert.equal(phaseReads, 0);
	} finally {
		restore();
	}
});
