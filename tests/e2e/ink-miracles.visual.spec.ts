import { PNG } from "pngjs";
import { expect, test } from "./browser-fixture";
import { openRun } from "./ink-render-fixture";

test("ink miracles render bounded cracks, mineral protection and SDF-occluded shafts", async ({
	page,
}, info) => {
	await page.addInitScript(() =>
		Object.defineProperty(navigator, "hardwareConcurrency", { value: 8 }),
	);
	await openRun(page);
	const route = await page.evaluate(async () => {
		const path = "/src/features/ink/sim/inkGridBake.ts";
		const { dispatchInkAction } = await import(/* @vite-ignore */ path);
		const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
		const { game } = scene;
		game.loop.stop();
		const session = Reflect.get(scene, "session");
		const fx = Reflect.get(window, "inkViewFixture").vfx;
		const ink = Reflect.get(window, "inkFixture");
		const state = session.state;
		scene.scene.stop("Toast");
		ink.stage = ink.prevStage = 4;
		state.phase = "night";
		state.elapsedSec = session.sys.data.balance.clock.daySec + 10;
		const events = [];
		const reshape = () =>
			dispatchInkAction(state, session.sys, "reshape", events);
		reshape();
		Reflect.get(scene, "view").features.present(events);
		const duringPrelude = fx.beats.miracle.active;
		scene.time.preUpdate();
		scene.time.update(scene.time.now + 150, 150);
		fx.update(state, session.sys, 0.24, 1);
		const pipe = fx.postFx;
		const u = pipe.inputs;
		const afterStrike = [
			u.shatterStrength > 0,
			u.rayStrength > 0,
			u.rayFromSky,
			u.paletteTo,
		];
		const cam = scene.cameras.main.stopFollow().removeBounds();
		const width = 400;
		const height = 240;
		scene.scale.resize(width, height);
		cam.setSize(width, height).setZoom(1).setScroll(0, 0);
		document.body.append(game.canvas);
		game.canvas.style.cssText =
			"position:fixed!important;left:0!important;top:0!important;margin:0!important;z-index:2147483647;image-rendering:pixelated;width:400px!important;height:240px!important";
		const art = scene.add.graphics().setDepth(1e6);
		const gl = Reflect.get(game.renderer, "gl") as WebGLRenderingContext;
		const blocker = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, blocker);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		const cells = new Uint8Array(16 * 16 * 4);
		for (let i = 3; i < cells.length; i += 4) cells[i] = 255;
		for (let y = 3; y < 8; y++)
			for (let x = 0; x < 16; x++) cells[(y * 16 + x) * 4 + 1] = 255;
		gl.texImage2D(
			gl.TEXTURE_2D,
			0,
			gl.RGBA,
			16,
			16,
			0,
			gl.RGBA,
			gl.UNSIGNED_BYTE,
			cells,
		);
		const fakeSdf = {
			disabled: false,
			occlusionReady: true,
			step() {},
			getSdfTexture: () => blocker,
			getRadianceTexture: () => blocker,
		};
		Object.assign(window, {
			renderS4(mode: string, row: number) {
				art.clear().fillStyle(0x7b7b7b, 1).fillRect(0, 0, width, height);
				art.fillStyle(0xea2c26, 1).fillRect(4, 4, 34, 34);
				for (let x = 0; x < width; x += 9) {
					art.fillStyle(x % 2 ? 0x48677a : 0x93b1b4, 1).fillRect(x, 200, 3, 36);
				}
				Object.assign(u, {
					stage: row < 0 ? 0 : 1,
					prevStage: 0,
					waveRadius: 2,
					eclipseProgress: 1,
					sealRadius: 0,
					chromaSplit: 0,
					beatId: 0,
					beatProgress: 0,
					beatStrength: 0,
					impactFlash: 0,
					invertFlash: 0,
					letterbox: 0,
					lineBoil: 0,
					brushDryness: 0,
					fluidStrength: 0,
					paletteFrom: row,
					paletteTo: row,
					paletteBlend: 1,
					shatterX: width / 2,
					shatterY: height / 2,
					shatterSeed: 17,
					shatterStrength: mode === "fracture" || mode === "healing" ? 1 : 0,
					shatterDecay: mode === "healing" ? 0.94 : 0.28,
					rayX: width / 2,
					rayY: height / 2,
					rayFromSky: true,
					miracleVermilion: 0.08,
					raySteps: mode === "low" ? 0 : 20,
					rayStrength: /^(rays|shadow|low)$/.test(mode) ? 1.6 : 0,
					radOriginX: 0,
					radOriginY: 0,
					radWorldW: width,
					radWorldH: height,
					radianceStrength: mode === "shadow" ? 0.002 : 0,
				});
				pipe.setRadiancePass(mode === "shadow" ? fakeSdf : null);
				game.renderer.preRender();
				scene.sys.render(game.renderer);
				game.renderer.postRender();
				return gl.getError();
			},
		});
		return { duringPrelude, afterStrike };
	});
	expect(route.duringPrelude).toBe(false);
	expect(route.afterStrike).toEqual([true, true, true, 4]);

	const capture = async (mode: string, row = -1) => {
		expect(
			await page.evaluate(
				({ mode, row }) => Reflect.get(window, "renderS4")(mode, row),
				{ mode, row },
			),
		).toBe(0);
		const bytes = await page
			.locator("canvas[data-test-webgl=ready]")
			.first()
			.screenshot();
		return { bytes, image: PNG.sync.read(bytes) };
	};
	const pixel = ({ data, width }: PNG, x: number, y: number) => {
		const at = (y * width + x) * 4;
		return [data[at], data[at + 1], data[at + 2]];
	};
	const palettes = [];
	for (let i = 0; i < 5; i++) {
		const { image } = await capture("palette", i);
		palettes.push(pixel(image, 200, 140));
		const [r, g, b] = pixel(image, 20, 20);
		expect(r - Math.max(g, b)).toBeGreaterThan(160);
	}
	expect(new Set(palettes.map((c) => c.join(","))).size).toBe(5);
	expect(palettes[0][1]).toBeGreaterThan(palettes[0][0]);
	expect(palettes[1][0]).toBeGreaterThan(palettes[1][2]);
	expect(palettes[2][2]).toBeGreaterThan(palettes[2][0]);

	const base = await capture("base");
	const crack = await capture("fracture");
	const fade = await capture("healing");
	const countCracks = (image: PNG) => {
		let n = 0;
		for (let i = 0; i < image.data.length; i += 4) {
			if (image.data[i] >= 235 && image.data[i + 1] >= 210) n++;
		}
		return n;
	};
	expect(countCracks(crack.image)).toBeGreaterThan(
		countCracks(base.image) + 75,
	);
	expect(countCracks(fade.image)).toBeLessThan(countCracks(crack.image) / 3);
	// At the striped terrain, most changes are exact texel offsets with a small crack overlay.
	let displaced = 0;
	let misses = 0;
	for (let y = 206; y < 228; y++) {
		for (let x = 6; x < 394; x++) {
			const shade = pixel(crack.image, x, y).join(",");
			if (shade === pixel(base.image, x, y).join(",")) continue;
			let match = false;
			for (let dx = -3; dx <= 3 && !match; dx++)
				match = shade === pixel(base.image, x + dx, y).join(",");
			if (match) displaced++;
			else misses++;
		}
	}
	expect(displaced).toBeGreaterThan(100);
	expect(displaced).toBeGreaterThan(misses * 2);

	const rays = await capture("rays");
	const shade = await capture("shadow");
	const low = await capture("low");
	const energy = (image: PNG) => {
		let sum = 0;
		for (let y = 130; y < 185; y++)
			for (let x = 100; x < 300; x++)
				sum += image.data[(y * image.width + x) * 4];
		return sum;
	};
	const neutral = energy(base.image);
	expect(energy(rays.image) - neutral).toBeGreaterThan(10_000);
	expect(energy(shade.image) - neutral).toBeLessThan(
		(energy(rays.image) - neutral) * 0.83,
	);
	expect(low.image.data.equals(base.image.data)).toBe(true);
	for (const [name, shot] of [
		["fracture", crack],
		["dawn-rays", rays],
		["sdf-shadow", shade],
	] as const)
		await info.attach(name, { body: shot.bytes, contentType: "image/png" });
});
