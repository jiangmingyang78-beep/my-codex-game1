import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Old Mill's Frost Crow has a readable silhouette and still winds up and throws", async ({
	page,
}, info) => {
	await restore(
		page,
		{
			camp: 3,
			elapsed: 40,
			weather: "clear",
			hero: { x: 1312, y: 568, light: 100, invulnerableSec: 25 },
		},
		false,
	);
	await page.evaluate(() => {
		const systems = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
		const step = systems.step;
		const report = {
			shape: null as { count: number; size: number[]; origin: number[] } | null,
			windup: false,
			shots: new Set<number>(),
		};
		Reflect.set(window, "frostCrowAudit", report);
		systems.step = function (...args: unknown[]) {
			const result = step.apply(this, args);
			const scene = this.scene;
			const state = scene.session?.state;
			const foe = state?.enemiesById.mill_frost_crow;
			if (!foe) return result;
			const sprite = scene.view?.entities.enemySprite(foe.id);
			const camera = scene.cameras.main;
			if (
				sprite &&
				camera.worldView.contains(sprite.x, sprite.y) &&
				sprite.willRender(camera)
			) {
				if (!report.shape) {
					const canvas = sprite.texture.getSourceImage() as HTMLCanvasElement;
					const ctx = canvas.getContext("2d");
					if (!ctx) throw new Error("Expected the generated crow texture");
					const pixels = ctx.getImageData(
						0,
						0,
						canvas.width,
						canvas.height,
					).data;
					let count = 0;
					for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 0) count++;
					report.shape = {
						count,
						size: [canvas.width, canvas.height],
						origin: [sprite.originX, sprite.originY],
					};
				}
				if (foe.phase === "windup" && sprite.isTinted && !sprite.tintFill)
					report.windup = true;
			}
			for (const shot of state.projectiles)
				if (shot.sourceId === foe.id) report.shots.add(shot.damage);
			return result;
		};
	});
	await button(page, "Continue Game").click();
	const observation = () =>
		page.evaluate(() => {
			const { shape, windup, shots } = Reflect.get(window, "frostCrowAudit");
			return { shape, windup, shots: [...shots] };
		});
	await expect.poll(observation, { timeout: 14_000 }).toMatchObject({
		shape: { size: [18, 18], origin: [0.5, 13 / 18] },
		windup: true,
		shots: [expect.any(Number)],
	});
	const { shape, shots } = await observation();
	expect(shots[0]).toBeCloseTo(1.2, 1);
	expect(shape.count).toBe(95);
	await page
		.locator("canvas")
		.first()
		.screenshot({
			path: info.outputPath("frost-crow-old-mill.png"),
		});
});
