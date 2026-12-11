import { PNG } from "pngjs";
import { expect, test } from "./browser-fixture";
import { openRun } from "./ink-render-fixture";

for (const cores of [4, 8])
	test(`paper stays on the same world pixels after a pan, integer zoom and resize (${cores} cores)`, async ({
		page,
	}, info) => {
		await page.addInitScript(
			(value) =>
				Object.defineProperty(navigator, "hardwareConcurrency", { value }),
			cores,
		);
		await openRun(page);
		await page.evaluate(() => {
			const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
			const { game } = scene;
			game.loop.stop();
			const session = Reflect.get(scene, "session");
			const controller = Reflect.get(window, "inkViewFixture").vfx;
			const ink = Reflect.get(window, "inkFixture");
			scene.scene.stop("Toast");
			scene.cameras.main.stopFollow().removeBounds();
			const backdrop = scene.add
				.rectangle(0, 0, 4096, 4096, 0x797979)
				.setDepth(1e6);
			const canvas = game.canvas;
			document.body.append(canvas);
			canvas.style.cssText =
				"position:fixed!important;left:0!important;top:0!important;margin:0!important;z-index:2147483647;image-rendering:pixelated";
			const tex = scene.textures.createCanvas("__ink-normal-study", 128, 96)!;
			const ctx = tex.getContext();
			ctx.fillStyle = "#c8c8c8";
			ctx.fillRect(0, 0, 128, 96);
			tex.refresh();
			const normal = document.createElement("canvas");
			normal.width = 128;
			normal.height = 96;
			const normals = normal.getContext("2d")!;
			normals.fillStyle = "#8080ff";
			normals.fillRect(0, 0, 128, 96);
			normals.fillStyle = "#d080e0";
			normals.fillRect(48, 32, 8, 32);
			tex.setDataSource(normal);
			scene.lights.enable().setAmbientColor(0x282828);
			for (const light of scene.lights.lights) light.setVisible(false);
			scene.lights.addLight(164, 158, 90, 0xffffff, 1.7);
			const relief = scene.add
				.image(160, 160, tex.key)
				.setPipeline("Light2D")
				.setDepth(1e6 + 1)
				.setVisible(false);
			Object.assign(window, {
				inkFrame(
					width: number,
					height: number,
					z: number,
					pan: number,
					level: number,
					color: number,
				) {
					ink.stage = ink.prevStage = level;
					relief.setVisible(color === -1);
					backdrop.setFillStyle(color === -1 ? 0x202020 : color);
					scene.scale.resize(width, height);
					canvas.style.setProperty("width", width + "px", "important");
					canvas.style.setProperty("height", height + "px", "important");
					const cam = scene.cameras.main;
					cam
						.setSize(width, height)
						.setZoom(z)
						.setScroll(160 - width / 2 + pan, 160 - height / 2 - pan);
					controller.update(session.state, session.sys, 0, 0);
					game.renderer.preRender();
					scene.sys.render(game.renderer);
					game.renderer.postRender();
					const matrix = Reflect.get(cam, "matrix");
					const pass = controller.postFx;
					const raster = pass?.pixelTarget;
					return {
						inkShader: pass?.currentShader.name,
						inkPixels: raster ? raster.columns * raster.rows : 0,
						x: Math.round(matrix.e - cam.scrollX * z) + 160 * z,
						y: Math.round(matrix.f - cam.scrollY * z) + 160 * z,
					};
				},
			});
		});
		const capture = async (
			w: number,
			h: number,
			z: number,
			pan: number,
			level: number,
			color: number,
		) => {
			const origin = await page.evaluate(
				(args) => Reflect.get(window, "inkFrame")(...args),
				[w, h, z, pan, level, color],
			);
			const bytes = await page
				.locator("canvas[data-test-webgl=ready]")
				.first()
				.screenshot();
			const png = PNG.sync.read(bytes);
			expect([png.width, png.height]).toEqual([w, h]);
			return { origin, png, bytes };
		};
		const extract = (shot: Awaited<ReturnType<typeof capture>>, z: number) => {
			const { png, origin } = shot;
			const patch: number[] = [];
			for (let y = 0; y < 24; y++)
				for (let x = 0; x < 24; x++) {
					const start = ((origin.y + y * z) * png.width + origin.x + x * z) * 4;
					for (let j = 0; j < z; j++)
						for (let i = 0; i < z; i++) {
							const sub = start + (j * png.width + i) * 4;
							if (
								!png.data
									.subarray(sub, sub + 3)
									.equals(png.data.subarray(start, start + 3))
							)
								throw Error("Non-uniform enlarged texel at " + [x, y, i, j, z]);
						}
					patch.push(...png.data.subarray(start, start + 3));
				}
			return Buffer.from(patch);
		};
		const reference = await capture(400, 225, 1, 0, 4, 0x797979);
		await info.attach("reference", {
			body: reference.bytes,
			contentType: "image/png",
		});
		const patch = extract(reference, 1);
		expect(new Set(patch).size).toBeGreaterThan(20);
		expect(reference.origin.inkShader).toBe("InkSteady");
		expect(reference.origin.inkPixels / (400 * 225)).toBeLessThan(0.26);
		expect(reference.origin.inkPixels / (400 * 225)).toBeGreaterThan(0.24);
		const nativeText = await page.evaluate(() => {
			const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
			const testText = scene.add.text(0, 0, "+4");
			const main = scene.cameras.main;
			const overlay = scene.cameras.getCamera("inkOverlay")!;
			const route = {
				excludedFromInk: (testText.cameraFilter & main.id) !== 0,
				includedInOverlay: (testText.cameraFilter & overlay.id) === 0,
			};
			testText.destroy();
			return route;
		});
		expect(nativeText).toEqual({ excludedFromInk: true, includedInOverlay: true });
		for (const [w, h, z, pan] of [
			[400, 225, 1, 7],
			[397, 227, 2, -5],
			[401, 229, 3, 8],
			[404, 232, 4, -3],
		]) {
			const shot = await capture(w, h, z, pan, 4, 0x797979);
			await info.attach("paper-" + [w, h, z, pan].join("-"), {
				body: shot.bytes,
				contentType: "image/png",
			});
			expect(
				extract(shot, z).equals(patch),
				JSON.stringify({ w, h, z, pan, at: shot.origin }),
			).toBe(true);
		}
		// Probe the pigment shoulder in each stage, including the protected vermilion shoulder at stage 3.
		for (const [level, color] of [
			[1, 0xb05d26],
			[2, 0xb026ab],
			[3, 0xc74721],
		]) {
			const shot = await capture(400, 225, 1, 0, level, color);
			const channel = [];
			for (let y = 16; y < 64; y++)
				for (let x = 32; x < 80; x++)
					channel.push(shot.png.data[(y * 400 + x) * 4 + 1]);
			expect(Math.max(...channel) - Math.min(...channel)).toBeGreaterThan(2);
			await info.attach("pigment-stage-" + level, {
				body: shot.bytes,
				contentType: "image/png",
			});
		}
		const lit = await capture(400, 225, 1, 0, 0, -1);
		const sumi = await capture(400, 225, 1, 0, 4, -1);
		const samples = (shot: typeof lit) => {
			const row = [];
			for (let x = -60; x <= 60; x++)
				row.push(
					shot.png.data[((shot.origin.y - 2) * 400 + shot.origin.x + x) * 4],
				);
			return row;
		};
		for (const shot of [lit, sumi]) {
			const row = samples(shot);
			expect(Math.max(...row) - Math.min(...row)).toBeGreaterThan(100);
			expect(new Set(row).size).toBeGreaterThan(12);
		}
		for (const [label, shot] of [
			["Light2D", lit],
			["rim-wash", sumi],
		] as const)
			await info.attach(label, { body: shot.bytes, contentType: "image/png" });
		const modes = await page.evaluate(() => {
			const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
			const controller = Reflect.get(window, "inkViewFixture").vfx;
			const session = Reflect.get(scene, "session");
			return [60, 44, 50, 56].map((fps) => {
				scene.game.loop.actualFps = fps;
				controller.update(session.state, session.sys, 0, 0);
				return controller.postFx.inputs.lowQuality;
			});
		});
		expect(modes).toEqual(
			cores <= 4 ? [true, true, true, true] : [false, true, true, false],
		);
		const geometry = await page.evaluate(() => {
			const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
			const session = Reflect.get(scene, "session");
			const controller = Reflect.get(window, "inkViewFixture").vfx;
			const ink = Reflect.get(window, "inkFixture");
			const overlay = controller.overlay;
			const counts = { seal: 0, brush: 0, scar: 0 };
			for (const [graphic, method, key] of [
				[overlay.sealGraphic, "clear", "seal"],
				[overlay.brushOverlay, "clear", "brush"],
				[overlay.scarGraphic, "lineBetween", "scar"],
			] as const) {
				const original = graphic[method].bind(graphic);
				graphic[method] = (...args: unknown[]) => {
					counts[key]++;
					return original(...args);
				};
			}
			ink.seal = {
				active: true,
				x: 160,
				y: 160,
				tx: 10,
				ty: 10,
				radiusTiles: 4,
			};
			ink.scarMask.add("12,13");
			controller.update(session.state, session.sys, 0.016, 1);
			overlay.brush(0.2);
			const first = { ...counts };
			ink.seal.x++;
			controller.update(session.state, session.sys, 0.016, 2);
			overlay.brush(0.4);
			overlay.drawScarTiles([{ tx: 12, ty: 13 }], session.sys.world.tileSize);
			const moved = { ...counts };
			ink.seal.active = false;
			overlay.brush(1);
			controller.update(session.state, session.sys, 0.016, 3);
			return {
				first,
				moved,
				ended: counts,
				brushVisible: overlay.brushOverlay.visible,
			};
		});
		expect(geometry.first).toEqual({ seal: 1, brush: 1, scar: 2 });
		expect(geometry.moved).toEqual(geometry.first);
		expect(geometry.ended).toEqual({ seal: 2, brush: 1, scar: 2 });
		expect(geometry.brushVisible).toBe(false);
	});
