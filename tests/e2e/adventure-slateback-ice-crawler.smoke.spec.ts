import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const name = "Slateback Ice Crawler";
const rest = "slateback-crawler:rest";
const step = "slateback-crawler:step";
const slot = "emberwood-torch:run:v1";

async function visitLedge(page: Page, elapsed: number, weather: string) {
	await restore(
		page,
		{
			elapsed,
			weather,
			camp: 3,
			hero: { x: 3448, y: 264, light: 100, invulnerableSec: 25 },
		},
		false,
	);
	await page.evaluate((key) => {
		const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
			.prototype;
		const image = factory.image;
		factory.image = function (...args: unknown[]) {
			const sprite = image.apply(this, args);
			if (args[2] === key) Reflect.set(window, "crawlerProbe", sprite);
			return sprite;
		};
	}, rest);
	await button(page, "Continue Game").click();
	await expect(page.getByText(/Ridge Beacon\s+·\s+Storm/)).toBeVisible();
}

function readCrawler(page: Page) {
	return page.evaluate(() => {
		const sprite = Reflect.get(window, "crawlerProbe");
		if (!sprite?.scene) return null;
		const camera = sprite.scene.cameras.main;
		return {
			name: sprite.name,
			visible: sprite.visible,
			onCamera:
				camera.worldView.contains(sprite.x, sprite.y) &&
				sprite.willRender(camera),
			interactive: Boolean(sprite.input || sprite.body),
			x: sprite.x,
			y: sprite.y,
			flip: sprite.flipX,
			key: sprite.texture.key,
			dimensions: [sprite.width, sprite.height],
			count: sprite.scene.children.list.filter(
				(child: { name: string }) => child.name === sprite.name,
			).length,
		};
	});
}

test("the Slateback patrols the Ridge Beacon at night without entering the save or Eternal", async ({
	page,
}, info) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await visitLedge(page, 320, "clear");
	await expect
		.poll(() => readCrawler(page))
		.toMatchObject({
			name,
			onCamera: true,
			interactive: false,
			y: 235,
			dimensions: [13, 7],
			count: 1,
		});

	const trace = await page.evaluate(async () => {
		const sprite = Reflect.get(window, "crawlerProbe");
		const keys = new Set<string>();
		const x = new Set<number>();
		const directions = new Set<boolean>();
		const record = () => {
			keys.add(sprite.texture.key);
			x.add(sprite.x);
			directions.add(sprite.flipX);
		};
		sprite.scene.events.on("postupdate", record);
		try {
			await new Promise((resolve) => setTimeout(resolve, 8900));
		} finally {
			sprite.scene.events.off("postupdate", record);
		}
		return { keys: [...keys], x: [...x], directions: [...directions] };
	});
	expect(trace.keys).toEqual(expect.arrayContaining([rest, step]));
	expect(trace.x).toEqual(expect.arrayContaining([3448, 3454]));
	expect(trace.directions).toEqual(expect.arrayContaining([true, false]));

	await page.emulateMedia({ reducedMotion: "reduce" });
	await expect
		.poll(() => readCrawler(page))
		.toMatchObject({
			key: rest,
			x: 3448,
			flip: false,
			onCamera: true,
		});
	const path = info.outputPath("slateback-beacon-night.png");
	await page.locator("canvas").first().screenshot({ path });
	await info.attach("Slateback on the Ridge Beacon stone", {
		path,
		contentType: "image/png",
	});

	await button(page, "Pause").click();
	await button(page, "Save progress").click();
	const saved = () => page.evaluate((key) => localStorage.getItem(key), slot);
	await expect
		.poll(async () => JSON.parse((await saved())!).state.elapsedSec)
		.toBeGreaterThan(321);
	expect(await saved()).not.toMatch(/slateback|crawler/i);
	await button(page, "Return to title").click();
	await expect.poll(() => readCrawler(page)).toBeNull();

	await launchAdventure(page);
	await button(page, "Continue Game").click();
	await expect
		.poll(() => readCrawler(page))
		.toMatchObject({ count: 1, x: 3448 });
	await button(page, "Pause").click();
	await button(page, "Return to title").click();
	await launchAdventure(page);
	await page.locator('[data-ocid="title.eternal_button"]').click();
	await button(page, "Start fighting").click();
	await expect(button(page, "Pause")).toBeVisible();
	expect(await readCrawler(page)).toBeNull();
});

test("the Slateback is still on the beacon stone at rest in light snow", async ({
	page,
}) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await visitLedge(page, 325, "light_snow");
	const atRest = { key: rest, x: 3448, flip: false, onCamera: true };
	await expect.poll(() => readCrawler(page)).toMatchObject(atRest);
	await page.waitForTimeout(900);
	expect(await readCrawler(page)).toMatchObject(atRest);
});

for (const [elapsed, weather] of [
	[32, "clear"],
	[320, "blizzard"],
] as const) {
	test(`the Slateback shelters at ${elapsed}s during ${weather}`, async ({
		page,
	}) => {
		await visitLedge(page, elapsed, weather);
		await expect
			.poll(() => readCrawler(page))
			.toMatchObject({
				visible: false,
				onCamera: false,
			});
	});
}
