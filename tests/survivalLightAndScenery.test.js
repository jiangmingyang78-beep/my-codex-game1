import assert from "node:assert/strict";
import test from "node:test";
import {
  createLightAt,
  createLitTilePainter,
} from "@/survival/litTilePainter.js";

test("light bands reuse geometry until the visible revision or tile bounds changes", () => {
	class Path {
		rects = [];
		rect(...args) {
			this.rects.push(args);
		}
	}
	const old = Object.getOwnPropertyDescriptor(globalThis, "Path2D");
	Object.defineProperty(globalThis, "Path2D", {
		configurable: true,
		value: Path,
	});
	try {
		let passes = 0;
		let revision = 7;
		let lightX = -16;
		const grid = {
			viewRevision: () => revision,
			forEachLitTile: (_view, callback) => {
				passes++;
				callback(lightX, 16, 1);
				callback(0, 0, 3);
				callback(16, 0, 4);
				callback(0, 16, 2);
			},
		};
		const deltas = [];
		const fills = [];
		const ctx = {
			save() {},
			restore() {},
			translate: (...args) => deltas.push(args),
			fill(path) {
				fills.push([this.fillStyle, path]);
			},
		};
		const paint = createLitTilePainter();
		const view = { x: -2, y: -2, width: 384, height: 224 };
		paint(ctx, grid, view, 1);
		const [weak, shimmer, glow] = fills.map((x) => x[1]);
		assert.equal(passes, 1);
		assert.deepEqual(weak.rects, [[-16, 16, 16, 16]]);
		assert.deepEqual(shimmer.rects, [[0, 16, 16, 16]]);
		assert.deepEqual(glow.rects, [
			[0, 0, 16, 16],
			[16, 0, 16, 16],
		]);
		const firstGlow = fills[2][0];
		view.x = -7;
		paint(ctx, grid, view, 0.5);
		assert.equal(passes, 1);
		assert.equal(fills[5][1], glow);
		assert.notEqual(fills[5][0], firstGlow);
		assert.deepEqual(deltas, [
			[2, 2],
			[7, 2],
		]);
		revision++;
		lightX = -32;
		paint(ctx, grid, view, 1);
		assert.equal(passes, 2);
		assert.deepEqual(fills[6][1].rects, [[-32, 16, 16, 16]]);
		view.x = -20;
		paint(ctx, grid, view, 1);
		assert.equal(passes, 3);
	} finally {
		if (old) Object.defineProperty(globalThis, "Path2D", old);
		else Reflect.deleteProperty(globalThis, "Path2D");
	}
});

test("same time and daylight bounds reuse interpolation, while schedule edits invalidate it", () => {
	const clock = { duskStart: 50, nightStart: 62 };
	const lightAt = createLightAt(100, () => clock);
	const first = lightAt(58);
	assert.equal(lightAt(58), first);
	assert.notEqual(lightAt(59), first);
	const second = lightAt(58);
	assert.deepEqual(second, first);
	clock.nightStart = 60;
	const shifted = lightAt(58);
	assert.notDeepEqual(shifted, first);
	assert.equal(lightAt(58), shifted);
});

test("camp scenery and ice holes preserve visibility, draw order, and coordinates", async (t) => {
	const original = Object.getOwnPropertyDescriptor(globalThis, "document");
	Object.defineProperty(globalThis, "document", {
		configurable: true,
		value: {
			createElement: () => ({
				toDataURL: () => "data:image/png;base64,",
				getContext: () => ({
					fillRect() {},
					putImageData() {},
					getImageData: (_x, _y, width, height) => ({
						data: new Uint8ClampedArray(width * height * 4),
					}),
				}),
			}),
		},
	});
	t.after(() => {
		if (original) Object.defineProperty(globalThis, "document", original);
		else Reflect.deleteProperty(globalThis, "document");
	});
	const { createRendererWorldScenery } = await import(
		"@/survival/rendererWorldScenery.js"
	);
	const calls = [];
	const ice = [];
	const positions = [];
	const fishing = { phase: "waiting" };
	const fishingSpots = [];
	const iceContext = {
		fillStyle: "",
		fillRect(...args) {
			ice.push([iceContext.fillStyle, ...args]);
		},
	};
	let visible = false;
	const scene = createRendererWorldScenery(
		{
			ctx: iceContext,
			camp: { x: 6, y: 16 },
			core: { x: 8, y: 16 },
			altars: [],
			spawnView: () => ({}),
			drawRaidMarker: () => calls.push("raid"),
			getFishingState: () => ({
				fishing,
				fishingSpot: fishingSpots[0],
				fishingSpots,
			}),
			drawFishingSplash: () => calls.push("fishing"),
			rainArt: {
				updateAndDraw() {
					calls.push("rain");
				},
			},
			campProjectDone: (id) => id === "stakes",
			drawCampProject: (id) => calls.push(id),
		},
		{
			inView: (x, y, margin) => {
				if (margin === undefined) {
					positions.push([x, y]);
					return x < 300;
				}
				assert.ok(margin >= 96);
				return visible;
			},
			rect() {},
			drawPlots: () => calls.push("plots"),
			drawGroundItems: () => calls.push("items"),
			gateDraw: () => calls.push("gate"),
		},
	);
	const paint = (mode, survival) =>
		scene.drawWorldScenery(
			survival,
			mode,
			"play",
			1,
			false,
			0.01,
			[],
			{
				draw() {
					calls.push("marks");
				},
			},
			() => calls.push("flame"),
		);
	paint("survival", { fuel: 20 });
	assert.deepEqual(calls.splice(0), [
		"marks",
		"raid",
		"fishing",
		"rain",
		"plots",
		"items",
	]);
	visible = true;
	paint("survival", { fuel: 20 });
	assert.deepEqual(calls.splice(0), [
		"marks",
		"raid",
		"fishing",
		"rain",
		"flame",
		"stakes",
		"plots",
		"items",
	]);
	visible = false;
	paint("adventure", null);
	assert.deepEqual(calls, ["flame", "gate", "flame"]);

	const { point } = await import("@/survival/config.js");
	const { drawIceFishingHole } = await import("@/game/textures/iceFishingArt");
	fishingSpots.push({ x: 4, y: 16 }, { x: 7, y: 2 }, { x: 43, y: 24 });
	const expectedPositions = fishingSpots.map((spot) => {
		const { x, y } = point(spot.x, spot.y);
		return [x, y];
	});
	for (const phase of ["waiting", "bite"]) {
		fishing.phase = phase;
		for (const [i, [x, y]] of expectedPositions.slice(0, 2).entries()) {
			drawIceFishingHole(iceContext, x, y, i === 0 ? phase : "idle", 1, false);
		}
		const expectedDraws = ice.splice(0);
		for (let i = 0; i < 24; i++) paint("survival", { fuel: 20 });
		assert.deepEqual(
			positions.splice(0),
			Array.from({ length: 24 }, () => expectedPositions).flat(),
		);
		assert.deepEqual(
			ice.splice(0),
			Array.from({ length: 24 }, () => expectedDraws).flat(),
		);
	}
});
