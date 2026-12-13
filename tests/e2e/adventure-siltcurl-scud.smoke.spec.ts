import type { Page } from "@playwright/test";
import {
	type AdventureSceneImage,
	button,
	restore,
} from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const name = "Siltcurl Scud";
const open = "siltcurl-scud:open";
const curl = "siltcurl-scud:curl";
const x = 60.55 * 16;
const y = 53.57 * 16;

async function visit(page: Page, elapsed: number, weather: string) {
	await restore(
		page,
		{
			elapsed,
			weather,
			camp: 2,
			hero: { x: 968, y: 888, light: 100, invulnerableSec: 20 },
			defeatedResidents: [
				"brook_woodcutter_a",
				"brook_ash_wolf",
				"brook_shield_guard",
			],
		},
		false,
	);
	await page.evaluate((key) => {
		const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
			.prototype;
		const create = factory.image;
		factory.image = function (...args: unknown[]) {
			const sprite = create.apply(this, args);
			if (args[2] === key) Reflect.set(window, "theScud", sprite);
			return sprite;
		};
	}, open);
	await button(page, "Continue Game").click();
	await expect(page.getByText(/Frozen Brook Logging Camp\s+·/)).toBeVisible({
		timeout: 18_000,
	});
}

const read = (page: Page) =>
	page.evaluate(() => {
		const sprite = Reflect.get(window, "theScud") as AdventureSceneImage;
		if (!sprite?.scene) return null;
		const camera = sprite.scene.cameras.main;
		return {
			name: sprite.name,
			x: sprite.x,
			y: sprite.y,
			width: sprite.width,
			height: sprite.height,
			pose: sprite.texture.key,
			onScreen:
				camera.worldView.contains(sprite.x, sprite.y) &&
				sprite.willRender(camera),
			interactive: Boolean(sprite.input || sprite.body),
		};
	});

test("The Scud curls under real shore ice and goes still with reduced motion", async ({
	page,
}, info) => {
	test.setTimeout(60_000);
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await visit(page, 39, "clear");
	await expect
		.poll(() => read(page))
		.toMatchObject({
			name,
			width: 13,
			height: 9,
			onScreen: true,
			interactive: false,
		});
	const moving = await page.evaluate(async ({ curl, open }) => {
		const sprite = Reflect.get(window, "theScud") as AdventureSceneImage;
		const positions = new Set<string>();
		const poses = new Set<string>();
		const events = sprite.scene.events;
		await new Promise<void>((resolve) => {
			const finish = () => {
				clearTimeout(timeout);
				events.off("postupdate", sample);
				resolve();
			};
			const sample = () => {
				if (!sprite.visible) return;
				positions.add(`${sprite.x},${sprite.y}`);
				poses.add(sprite.texture.key);
				if (positions.size > 3 && poses.has(curl) && poses.has(open)) finish();
			};
			const timeout = setTimeout(finish, 20_000);
			events.on("postupdate", sample);
			sample();
		});
		return { count: positions.size, poses: [...poses] };
	}, { curl, open });
	expect(moving.count).toBeGreaterThan(3);
	expect(moving.poses.sort()).toEqual([curl, open]);
	await page.emulateMedia({ reducedMotion: "reduce" });
	await expect.poll(() => read(page)).toMatchObject({ x, y, pose: open });
	await page
		.locator("canvas")
		.first()
		.screenshot({
			path: info.outputPath("scud-under-ice.png"),
		});
	expect(await read(page)).toMatchObject({ x, y, pose: open, onScreen: true });
	await button(page, "Pause").click();
	await button(page, "Save progress").click();
	await expect(
		page.getByText("Progress saved.", { exact: true }),
	).toBeVisible();
	expect(
		await page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1")),
	).not.toMatch(/siltcurl|scud/i);
});

for (const [elapsed, weather, onScreen] of [
	[39, "light_snow", true],
	[39, "blizzard", false],
	[320, "clear", false],
] as const) {
	test(`The Scud visibility in ${weather} at ${elapsed}s`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion: "reduce" });
		await visit(page, elapsed, weather);
		await expect
			.poll(() => read(page))
			.toMatchObject({ x, y, pose: open, onScreen });
	});
}
