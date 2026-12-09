import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Shadowed Frost Bog's resident keeps its area warning and damage", async ({
	page,
}, info) => {
	await restore(
		page,
		{
			camp: 3,
			elapsed: 40,
			weather: "clear",
			hero: { x: 1832, y: 552, light: 100 },
		},
		false,
	);
	await page.evaluate(() => {
		const systems = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
		const step = systems.step;
		const report = {
			shape: null as {
				count: number;
				size: number[];
				origin: number[];
				key: string;
				dataUrl: string;
			} | null,
			visibleWindup: false,
			areaHit: 0,
			areaRadius: 0,
			projectiles: false,
		};
		Reflect.set(window, "bogSpitterAudit", report);
		const observedViews = new WeakSet<object>();
		systems.step = function (...args: unknown[]) {
			const scene = this.scene;
			const view = scene.view;
			if (view?.processCombatEvents && !observedViews.has(view)) {
				observedViews.add(view);
				const handle = view.processCombatEvents;
				view.processCombatEvents = function (
					events: {
						type: string;
						payload: Record<string, unknown>;
					}[],
				) {
					for (const { type, payload } of events) {
						if (
							type === "enemy.aoe_detonated" &&
							payload.enemyId === "bog_spitter"
						)
							report.areaRadius = Number(payload.radius);
						if (
							type === "combat.hit" &&
							payload.cause === "bog_spitter" &&
							!report.areaHit
						)
							report.areaHit = Number(payload.amount);
					}
					return handle.call(this, events);
				};
			}
			const result = step.apply(this, args);
			const state = scene.session?.state;
			const foe = state?.enemiesById.deep_bog_spitter;
			if (!foe) return result;
			const sprite = scene.view?.entities.enemySprite(foe.id);
			const camera = scene.cameras.main;
			if (
				sprite &&
				camera.worldView.contains(sprite.x, sprite.y) &&
				sprite.willRender(camera)
			) {
				if (foe.phase === "windup" && sprite.isTinted && !sprite.tintFill)
					report.visibleWindup = true;
				if (!report.shape && !sprite.isTinted) {
					const canvas = sprite.texture.getSourceImage() as HTMLCanvasElement;
					const ctx = canvas.getContext("2d");
					if (!ctx) throw new Error("Missing Bog Spitter texture");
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
						key: sprite.texture.key,
						dataUrl: canvas.toDataURL(),
					};
				}
			}
			if (
				state.projectiles.some(
					(shot: { sourceId: string }) => shot.sourceId === foe.id,
				)
			)
				report.projectiles = true;
			return result;
		};
	});

	await button(page, "Continue Game").click();
	const read = () =>
		page.evaluate(() => Reflect.get(window, "bogSpitterAudit"));
	await expect.poll(read, { timeout: 16_000 }).toMatchObject({
		shape: { size: [18, 18], origin: [0.5, 14 / 18], key: "enemy:bog_spitter" },
		visibleWindup: true,
		areaHit: expect.closeTo(2.6, 2),
		areaRadius: 20.8,
		projectiles: false,
	});

	const { shape, areaHit } = await read();
	await info.attach("Live Bog Spitter texture", {
		body: Buffer.from(shape.dataUrl.split(",")[1], "base64"),
		contentType: "image/png",
	});
	await page
		.locator("canvas")
		.first()
		.screenshot({ path: info.outputPath("shadowed-frost-bog.png") });
	await info.attach("First area hit", {
		body: JSON.stringify({ damage: areaHit }),
		contentType: "application/json",
	});
	expect(shape.count).toBe(123);
});
