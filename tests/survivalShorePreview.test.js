import assert from "node:assert/strict";
import test from "node:test";
import { createSurvivalDepth } from "@/survival/survivalDepth.js";

await test("stationary shore preview survives sparse terrain cache hits and respects freeze and thaw", async () => {
	const prior = Object.getOwnPropertyDescriptor(globalThis, "document");
	const ctx = {
		drawImage() {},
		save() {},
		restore() {},
		translate() {},
		clearRect() {},
		fillRect() {},
		putImageData() {},
		getImageData: (_x, _y, w, h) => ({
			data: new Uint8ClampedArray(w * h * 4),
		}),
	};
	Object.defineProperty(globalThis, "document", {
		configurable: true,
		value: {
			createElement: () => ({ getContext: () => ctx, toDataURL: () => "" }),
		},
	});
	try {
		const { createRendererTerrain } = await import(
			"@/survival/rendererTerrain.js"
		);
		const state = {
			mode: "survival",
			tick: 0,
			seededWorld: {},
			survival: { removed: [] },
			camera: { x: 0, y: 0 },
			player: { x: 32, y: 24 },
			weatherMods: {},
			elementGrid: { surfaceAt: (x) => (x === frozenX ? "ice" : undefined) },
		};
		let frozenX = -1;
		let reads = 0;
		const pixels = [];
		const surfaces = [];
		const edge = Object.freeze({ water: 0, open: 15, ice: 0 });
		const renderer = createRendererTerrain(
			{
				ctx,
				getState: () => state,
				terrainCacheEnabled: true,
				containsTile: (x, y) => (x === 1 || x === 3) && y === 1,
				terrainTile: () => {
					reads++;
					return 5;
				},
				biomeAt: () => undefined,
				getNaturalHits: () => new Map(),
				getTerrainHelpers: () => ({
					edgeInfo: () => edge,
					waterTexture: () => surfaces.push("water"),
					groundTexture: (_land, _detail, floor) => surfaces.push(floor),
					drawShores: (_ctx, x, _y, _type, mask, frame) => {
						if (x === frozenX * 16)
							assert.deepEqual([mask.ice, frame], [15, 0]);
					},
				}),
			},
			{ rect: (...args) => pixels.push(args) },
		);
		renderer.tiles();
		assert.equal(pixels.length, 6);
		assert.ok(pixels.splice(0).every(([, x]) => x >= 16 && x < 32));
		frozenX = 1;
		state.tick = 1;
		renderer.tiles();
		assert.deepEqual(surfaces.splice(0), ["water", "water", 4, "water"]);
		assert.equal(pixels.length, 6);
		assert.ok(pixels.splice(0).every(([, x]) => x >= 48 && x < 64));
		state.player.x = 12;
		renderer.tiles();
		assert.equal(pixels.length, 0);
		frozenX = -1;
		renderer.tiles();
		assert.equal(pixels.length, 6);
		assert.equal(reads, 2);
	} finally {
		if (prior) Object.defineProperty(globalThis, "document", prior);
		else Reflect.deleteProperty(globalThis, "document");
	}
});

test("dynamic water underfoot ripples, dry mixed ground and ice do not", () => {
	const pixels = [];
	const depth = createSurvivalDepth(
		{},
		{ rect: (...args) => pixels.push(args) },
	);
	for (const surface of ["water", "ice", undefined]) {
		depth.begin(
			{
				mode: "survival",
				survival: {},
				player: { x: 52, y: 12 },
				tick: 0,
				elementGrid: { surfaceAt: () => surface },
			},
			[],
		);
		depth.drawWater();
		assert.equal(pixels.splice(0).length, surface === "water" ? 6 : 0);
	}
});
