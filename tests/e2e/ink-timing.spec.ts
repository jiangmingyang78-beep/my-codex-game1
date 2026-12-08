import { expect, test } from "./browser-fixture";
import { openRun } from "./ink-render-fixture";

test.describe("4x mobile renderer", () => {
	test.use({
		viewport: { width: 390, height: 844 },
		deviceScaleFactor: 3,
		hasTouch: true,
		isMobile: true,
		userAgent:
			"Mozilla/5.0 (Linux; Android 12; Pixel 5) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0 Mobile Safari/537.36",
	});
	test("times steady adventure stages", async ({ page }, info) => {
		const cdp = await page.context().newCDPSession(page);
		await openRun(page);
		await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
		const metrics = await page.evaluate(async () => {
			const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
			const game = scene.game;
			const gl = Reflect.get(game.renderer, "gl") as WebGLRenderingContext;
			const ext = gl.getExtension("EXT_disjoint_timer_query");
			const controller = Reflect.get(window, "inkViewFixture").vfx;
			const stage = Reflect.get(window, "inkFixture");
			let draws = 0,
				clears = 0,
				renderStart = 0,
				renderMs = 0,
				updateMs = 0;
			const overlay = controller.overlay ?? controller;
			for (const graphic of [
				overlay.sealGraphic,
				overlay.scarGraphic,
				overlay.brushOverlay,
			]) {
				const clear = graphic.clear.bind(graphic);
				graphic.clear = () => {
					clears++;
					return clear();
				};
			}
			const update = controller.update.bind(controller);
			controller.update = (...args: unknown[]) => {
				const start = performance.now();
				update(...args);
				updateMs += performance.now() - start;
			};
			const pre = game.renderer.preRender.bind(game.renderer);
			game.renderer.preRender = () => {
				renderStart = performance.now();
				pre();
			};
			game.events.on("postrender", () => {
				renderMs += performance.now() - renderStart;
			});
			const frames = (n: number) =>
				new Promise<void>((resolve) => {
					const done = () => {
						if (--n === 0) {
							game.events.off("postrender", done);
							resolve();
						}
					};
					game.events.on("postrender", done);
				});
			const reports = [];
			for (const level of [0, 4, 0]) {
				stage.stage = stage.prevStage = level;
				await frames(20);
				const fx = controller.postFx;
				const attached = scene.cameras.main.postPipelines.some(
					(pipeline) => pipeline.name === "InkWorldPostFX",
				);
				if (attached !== (level === 4) || !!fx !== attached)
					throw Error("Unexpected ink pipeline attachment");
				const pending: WebGLQuery[] = [];
				const gpuMs: number[] = [];
				if (fx) {
					const draw = fx.onDraw.bind(fx);
					fx.onDraw = (target: unknown) => {
						draws++;
						if (ext && gl.getParameter(ext.GPU_DISJOINT_EXT)) {
							for (const query of pending.splice(0)) ext.deleteQueryEXT(query);
						}
						while (
							pending.length &&
							ext.getQueryObjectEXT(pending[0], ext.QUERY_RESULT_AVAILABLE_EXT)
						) {
							const q = pending.shift();
							gpuMs.push(ext.getQueryObjectEXT(q, ext.QUERY_RESULT_EXT) / 1e6);
							ext.deleteQueryEXT(q);
						}
						const q = ext && pending.length < 6 && ext.createQueryEXT();
						if (q) ext.beginQueryEXT(ext.TIME_ELAPSED_EXT, q);
						draw(target);
						if (q) {
							ext.endQueryEXT(ext.TIME_ELAPSED_EXT);
							pending.push(q);
						}
					};
				}
				draws = clears = renderMs = updateMs = 0;
				const start = performance.now();
				await frames(72);
				const elapsed = performance.now() - start;
				reports.push({
					stage: level,
					frames: 72,
					fps: 72000 / elapsed,
					renderCpuMs: renderMs / 72,
					inkUpdateMs: updateMs / 72,
					draws,
					clears,
					gpuTimer: !!ext,
					gpuSamples: gpuMs.length,
					postFxGpuMs: gpuMs.length
						? gpuMs.reduce((a, b) => a + b, 0) / gpuMs.length
						: null,
				});
				if (ext) for (const query of pending) ext.deleteQueryEXT(query);
			}
			return reports;
		});
		expect(metrics.map((m) => m.draws)).toEqual([0, 72, 0]);
		const json = JSON.stringify(metrics);
		console.log("INK_METRICS " + json);
		await info.attach("ink-timing", {
			body: json,
			contentType: "application/json",
		});
	});
});
