import { readFile } from "node:fs/promises";
import { PNG } from "pngjs";
import { expect, test } from "./browser-fixture";
import { openRun } from "./ink-render-fixture";

test("S5 evolves an edge-only Gray–Scott field and moves baked ridges without a redraw", async ({
	page,
}) => {
	await page.addInitScript(() =>
		Object.defineProperty(navigator, "hardwareConcurrency", { value: 8 }),
	);
	await openRun(page);
	const setup = await page.evaluate(() => {
		const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
		const { game } = scene;
		game.loop.stop();
		scene.scene.stop("Toast");
		const { state, sys } = Reflect.get(scene, "session");
		const screen = Reflect.get(scene, "view");
		const ink = Reflect.get(window, "inkFixture");
		const field = Reflect.get(window, "inkViewFixture").vfx.fluid.backlash;
		const horizon = Reflect.get(window, "inkViewFixture").horizon;
		const cam = scene.cameras.main.stopFollow().removeBounds();
		const gl = Reflect.get(game.renderer, "gl") as WebGLRenderingContext;
		game.loop.actualFps = 60;
		scene.scale.resize(400, 240);
		cam.setSize(400, 240).setZoom(1).setScroll(360, 360);
		const render = () => {
			game.renderer.preRender();
			scene.sys.render(game.renderer);
			game.renderer.postRender();
		};

		let uploads = 0;
		for (const layer of horizon.layers) {
			const texture = scene.textures.get(layer.key);
			const original = texture.refresh.bind(texture);
			texture.refresh = () => {
				uploads++;
				return original();
			};
		}
		ink.stage = 4;
		horizon.sync(ink.stage === 4, 0);
		render();
		const p0 = horizon.layers.map(
			(layer: { first: Phaser.GameObjects.Image }) => layer.first.x,
		);
		cam.setScroll(460, 360);
		render();
		const shifts = horizon.layers.map(
			(layer: { first: Phaser.GameObjects.Image }, i: number) =>
				p0[i] - layer.first.x,
		);
		const layers = horizon.layers.filter(
			(layer: { first: Phaser.GameObjects.Image }) => layer.first.visible,
		).length;

		ink.stage = 0;
		ink.maxHpPenalty = 5;
		horizon.sync(ink.stage === 4, 0);
		const steps = [];
		for (let i = 0; i < 8; i++) {
			Reflect.get(window, "inkViewFixture").vfx.update(state, sys, 1 / 60, 0);
			render();
			steps.push(field.steps);
		}
		const active = !!field.getTexture();
		const dimensions = [field.width, field.height];
		const backdrop = scene.add
			.rectangle(0, 0, 3000, 3000, 0xa6aaa6)
			.setScrollFactor(0)
			.setDepth(1e6);
		backdrop.setOrigin(0);
		const canvas = game.canvas;
		document.body.append(canvas);
		canvas.style.cssText =
			"position:fixed;left:0;top:0;z-index:2147483647;image-rendering:pixelated;width:400px;height:240px";
		Object.assign(window, {
			s5BacklashFrame(mode: string) {
				if (mode === "none") field.sync(0, 0, "high");
				else if (mode === "low") field.sync(1 / 60, 0.9, "low");
				render();
				return {
					error: gl.getError(),
					live: !!field.getTexture(),
					steps: field.steps,
				};
			},
		});
		return { shifts, uploads, layers, steps, active, dimensions };
	});
	expect(setup.shifts).toEqual([8, 16, 28]);
	expect(setup.layers).toBe(3);
	expect(setup.uploads).toBe(0);
	expect(setup.steps).toEqual([0, 2, 2, 4, 4, 6, 6, 8]);
	expect(setup.active).toBe(true);
	expect(setup.dimensions).toEqual([128, 72]);

	const capture = async (mode: string) => {
		const state = await page.evaluate(
			(value) => Reflect.get(window, "s5BacklashFrame")(value),
			mode,
		);
		expect(state.error).toBe(0);
		const canvas = page.locator("canvas[data-test-webgl=ready]").first();
		return { state, image: PNG.sync.read(await canvas.screenshot()) };
	};
	const live = await capture("live");
	const low = await capture("low");
	const blank = await capture("none");
	expect(live.state.live).toBe(true);
	expect(low.state.live).toBe(false);
	expect(low.state.steps).toBe(live.state.steps);
	for (const { image } of [live, low]) {
		const { width, height, data } = image;
		let edgeChanges = 0;
		for (let y = 0; y < height; y++) {
			for (let x = 0; x < width; x++) {
				const at = (y * width + x) * 4;
				if (data[at] === blank.image.data[at]) continue;
				expect(
					x < width * 0.095 ||
						x >= width * 0.905 ||
						y < height * 0.095 ||
						y >= height * 0.905,
				).toBe(true);
				edgeChanges++;
			}
		}
		expect(edgeChanges).toBeGreaterThan(25);
	}
});

test("HUD scroll and finalized card download a live scene and a cinnabar stamp", async ({
	page,
}) => {
	await openRun(page);
	const worldSeed = await page.evaluate(() => {
		const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
		const run = Reflect.get(scene, "session");
		run.state.hero.hp = 100;
		run.state.hero.invulnerableSec = 25;
		return (run.state.arenaSeed ?? run.state.seed) >>> 0;
	});
	const hash = Buffer.from(String(worldSeed), "ascii").reduce(
		(word, byte) => Math.imul(word ^ byte, 0x01000193),
		0x811c9dc5,
	);
	const fingerprint = (hash >>> 0).toString(16).padStart(8, "0");
	const save = async (label: string, variant: string) => {
		const request = page.waitForEvent("download");
		await page.getByRole("button", { name: label }).click();
		const download = await request;
		expect(download.suggestedFilename()).toBe(
			`emberwood-${variant}-${fingerprint}.png`,
		);
		const path = await download.path();
		if (!path) throw new Error("Missing downloaded PNG.");
		const { width, height, data } = PNG.sync.read(await readFile(path));
		expect(width).toBeGreaterThan(400);
		expect(height).toBeGreaterThan(240);
		let stamp = 0;
		for (let y = height - 67; y < height - 16; y++) {
			for (let x = width - 87; x < width - 36; x++) {
				const at = (y * width + x) * 4;
				if (data[at] === 168 && data[at + 1] === 49 && data[at + 2] === 38)
					stamp++;
			}
		}
		expect(stamp).toBeGreaterThan(100);
		const colors = new Set();
		for (let y = 96; y < height - 90; y += 7)
			for (let x = 48; x < width - 48; x += 7) {
				const at = (y * width + x) * 4;
				colors.add((data[at] << 16) | (data[at + 1] << 8) | data[at + 2]);
			}
		expect(colors.size).toBeGreaterThan(16);
	};
	await save("Save scene as scroll", "scroll");
	await expect(
		page.getByRole("button", { name: "Download sealed scroll" }),
	).toHaveCount(0);
	await page.evaluate(() => {
		const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
		const run = Reflect.get(scene, "session");
		Reflect.get(window, "inkFixture").stage = 4;
		run.setPaused(false);
	});
	const hud = page.locator("[data-hud-ink]");
	await expect(hud).toContainText("Return to Ink");
	await page.keyboard.press("x");
	await expect(hud).toContainText("Shared cooldown");
	await page.keyboard.press("v");
	await expect(hud).toContainText("Natural");
	await save("Download sealed scroll", "sealed");
	await page.evaluate(() => {
		const scene = window.__EMBERWOOD_TEST__!.getAdventureScene()!;
		Reflect.get(scene, "session").state.hero.hp = 0;
	});
	const result = page.getByRole("region", { name: "Run results" });
	await expect(
		result.getByRole("button", { name: "Save scene as scroll" }),
	).toBeVisible();
});

test("Canvas renders static backlash corners and keeps the baked horizon", async ({
	page,
}) => {
	await page.addInitScript(() => {
		const original = HTMLCanvasElement.prototype.getContext;
		HTMLCanvasElement.prototype.getContext = new Proxy(original, {
			apply(target, canvas, args) {
				return /^(?:experimental-)?webgl2?$/.test(args[0])
					? null
					: Reflect.apply(target, canvas, args);
			},
		});
	});
	await openRun(page);
	const state = await page.evaluate(async () => {
		const scene = window.__EMBERWOOD_TEST__!.getAdventureScene()!;
		const ink = Reflect.get(window, "inkFixture");
		ink.stage = ink.prevStage = 4;
		ink.maxHpPenalty = 3;
		const view = Reflect.get(scene, "view");
		await new Promise(requestAnimationFrame);
		await new Promise(requestAnimationFrame);
		const fluid = Reflect.get(window, "inkViewFixture").vfx.fluid;
		return {
			gpu: "gl" in scene.game.renderer,
			staticCorners: fluid.backlashCorners.corners.filter(
				(sprite: { visible: boolean }) => sprite.visible,
			).length,
			steps: fluid.backlash.steps,
			live: !!fluid.backlash.getTexture(),
			ridges: Reflect.get(window, "inkViewFixture").horizon.layers.filter(
				(ridge: { first: { visible: boolean } }) => ridge.first.visible,
			).length,
		};
	});
	expect(state).toEqual({
		gpu: false,
		staticCorners: 4,
		steps: 0,
		live: false,
		ridges: 3,
	});
});
