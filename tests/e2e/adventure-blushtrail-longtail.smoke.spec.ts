import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const perched = "blushtrail-longtail:perched";
const flick = "blushtrail-longtail:flick";

async function enter(page: Page, weather: string, elapsed = 24) {
	await restore(
		page,
		{
			camp: 2,
			hero: { x: 824, y: 392, invulnerableSec: 30 },
			elapsed,
			weather,
		},
		false,
	);
	await page.evaluate((key) => {
		const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
			.prototype;
		const original = factory.image;
		factory.image = function (...args: unknown[]) {
			const sprite = original.apply(this, args);
			if (args[2] === key) Reflect.set(window, "longtail", sprite);
			return sprite;
		};
	}, perched);
	await button(page, "Continue Game").click();
}

async function observation(page: Page) {
	return page.evaluate(() => {
		const bird = Reflect.get(window, "longtail");
		if (!bird?.scene) return null;
		const camera = bird.scene.cameras.main;
		return {
			name: bird.name,
			width: bird.width,
			height: bird.height,
			x: Math.round(bird.x),
			y: Math.round(bird.y),
			visible:
				camera.worldView.contains(bird.x, bird.y) && bird.willRender(camera),
			pose: bird.texture.key,
			interactive: Boolean(bird.input || bird.body),
		};
	});
}

test("the original longtail perches and flicks its tail outside the Old Mill", async ({
	page,
}, info) => {
	await enter(page, "clear");
	await expect
		.poll(() => observation(page), { timeout: 8_000 })
		.toMatchObject({
			name: "Blushtrail Longtail",
			width: 16,
			height: 9,
			x: 817,
			y: 353,
			visible: true,
			interactive: false,
		});
	await expect
		.poll(() => observation(page), { timeout: 12_000, intervals: [65] })
		.toMatchObject({ pose: flick, visible: true });
	await page
		.locator("canvas")
		.first()
		.screenshot({ path: info.outputPath("old-mill-longtail.png") });
	await page.emulateMedia({ reducedMotion: "reduce" });
	await expect.poll(() => observation(page)).toMatchObject({ pose: perched });
	const poses = await page.evaluate(() => {
		const bird = Reflect.get(window, "longtail");
		const setTexture = bird.setTexture;
		const changes = new Set<string>([bird.texture.key]);
		bird.setTexture = function (key: string) {
			changes.add(key);
			return setTexture.call(this, key);
		};
		return new Promise<string[]>((resolve) =>
			setTimeout(() => resolve([...changes]), 5700),
		);
	});
	expect(poses).toEqual([perched]);
	await button(page, "Pause").click();
	await button(page, "Save progress").click();
	const save = await page.evaluate(() =>
		localStorage.getItem("emberwood-torch:run:v1"),
	);
	expect(save).toBeTruthy();
	expect(save).not.toMatch(/blushtrail|longtail/i);
	await button(page, "Return to title").click();
	await expect.poll(() => observation(page)).toBeNull();
});

for (const [weather, elapsed, visible] of [
	["light_snow", 24, true],
	["blizzard", 24, false],
	["clear", 311, false],
] as const) {
	test(`longtail habitat visibility: ${weather}, ${elapsed}s`, async ({
		page,
	}) => {
		await enter(page, weather, elapsed);
		await expect.poll(() => observation(page)).toMatchObject({ visible });
	});
}
