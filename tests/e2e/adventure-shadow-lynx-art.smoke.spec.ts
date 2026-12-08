import { writeFile } from "node:fs/promises";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("the live Shadow Lynx has an original sprite and retains its lunge and hit flash", async ({
	page,
}, info) => {
	await restore(
		page,
		{
			camp: 3,
			elapsed: 325,
			weather: "clear",
			hero: {
				x: 1656,
				y: 296,
				facingX: 1,
				facingY: 0,
				light: 6,
				invulnerableSec: 25,
			},
		},
		false,
	);
	await page.evaluate(() => {
		const systems = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
		const step = systems.step;
		const history = new Set<string>();
		Reflect.set(window, "lynxObservation", history);
		systems.step = function (...args: unknown[]) {
			const result = step.apply(this, args);
			const scene = this.scene;
			const state = scene.session?.state;
			const lynx = state?.enemiesById.deep_shadow_lynx;
			if (!lynx) return result;
			const sprite = scene.view?.entities.enemySprite(lynx.id);
			const camera = scene.cameras.main;
			if (
				sprite &&
				camera.worldView.contains(sprite.x, sprite.y) &&
				sprite.willRender(camera)
			) {
				const key = sprite.texture.key;
				if (!Reflect.has(window, "lynxArtPixels")) {
					const canvas = sprite.texture.getSourceImage() as HTMLCanvasElement;
					const pixels = canvas
						.getContext("2d")!
						.getImageData(0, 0, 18, 18).data;
					let occupied = 0;
					for (let alpha = 3; alpha < pixels.length; alpha += 4) {
						if (pixels[alpha] !== 0) occupied++;
					}
					Reflect.set(window, "lynxArtPixels", occupied);
					Reflect.set(window, "lynxTexturePng", canvas.toDataURL("image/png"));
					scene.game.events.once("postrender", () => {
						Reflect.set(
							window,
							"lynxFirstFrame",
							scene.game.canvas.toDataURL("image/png"),
						);
					});
				}
				history.add(key);
				if (lynx.phase === "windup" && sprite.isTinted && !sprite.tintFill)
					history.add(`windup:${key}`);
				if (sprite.tintFill) history.add(`hit:${key}`);
				history.add(`phase:${lynx.phase}`);
				Reflect.set(window, "lynxPoint", {
					dx: lynx.x - state.hero.x,
					dy: lynx.y - state.hero.y,
					dimensions: [sprite.width, sprite.height],
					anchor: [sprite.originX, sprite.originY],
					artPixels: Reflect.get(window, "lynxArtPixels"),
				});
			}
			return result;
		};
	});
	await button(page, "Continue Game").click();
	const observations = () =>
		page.evaluate(() => [...Reflect.get(window, "lynxObservation")]);
	await expect
		.poll(observations, { timeout: 15000 })
		.toContain("enemy:shadow_lynx");
	await expect
		.poll(observations, { timeout: 12000 })
		.toContain("windup:enemy:shadow_lynx");
	await expect.poll(observations).toContain("phase:attack");
	const point = () => page.evaluate(() => Reflect.get(window, "lynxPoint"));
	expect(await point()).toMatchObject({
		dimensions: [18, 18],
		anchor: [0.5, 14 / 18],
	});
	expect((await point()).artPixels).toBeGreaterThan(105);
	const attachPng = async (key: string, file: string, caption: string) => {
		const data = await page.evaluate(
			(name) => Reflect.get(window, name) as string,
			key,
		);
		const path = info.outputPath(file);
		await writeFile(path, Buffer.from(data.split(",")[1], "base64"));
		await info.attach(caption, { path, contentType: "image/png" });
	};
	await attachPng(
		"lynxTexturePng",
		"lynx-texture.png",
		"Live lynx palette texture",
	);
	await attachPng(
		"lynxFirstFrame",
		"lynx-first-frame.png",
		"Shadow Lynx on approach",
	);

	await page.keyboard.down("Space");
	try {
		const deadline = Date.now() + 18000;
		while (
			Date.now() < deadline &&
			!(await observations()).includes("hit:enemy:shadow_lynx")
		) {
			const { dx, dy } = await point();
			const direction =
				Math.abs(dx) >= Math.abs(dy)
					? dx < 0
						? "a"
						: "d"
					: dy < 0
						? "w"
						: "s";
			await page.keyboard.down(direction);
			try {
				await page.waitForTimeout(100);
			} finally {
				await page.keyboard.up(direction);
			}
		}
		expect(await observations()).toContain("hit:enemy:shadow_lynx");
	} finally {
		await page.keyboard.up("Space");
	}
});
