import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const sniff = "ashstripe-badger:sniff";
const scrape = "ashstripe-badger:scrape";

async function visitBank(page: Page, elapsed: number, weather: string) {
	await restore(
		page,
		{
			elapsed,
			weather,
			camp: 3,
			hero: { x: 200, y: 1372, light: 100, invulnerableSec: 40 },
		},
		false,
	);
	await page.evaluate((texture) => {
		const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
			.prototype;
		const add = factory.image;
		factory.image = function (...args: unknown[]) {
			const sprite = add.apply(this, args);
			if (args[2] === texture) {
				const frames = [texture];
				Reflect.set(window, "badgerActor", sprite);
				Reflect.set(window, "badgerFrames", frames);
				const setTexture = sprite.setTexture;
				sprite.setTexture = function (key: string) {
					frames.push(key);
					return setTexture.call(this, key);
				};
			}
			return sprite;
		};
	}, sniff);
	await button(page, "Continue Game").click();
	await expect(
		page.getByText(/Ashen Trade Route Wreck\s+·\s+Storm/),
	).toBeVisible();
}

function actor(page: Page) {
	return page.evaluate(() => {
		const sprite = Reflect.get(window, "badgerActor");
		if (!sprite?.scene) return null;
		const { name, x, y, width, height, texture } = sprite;
		const camera = sprite.scene.cameras.main;
		return {
			name,
			x,
			y,
			width,
			height,
			key: texture.key,
			inFrame: camera.worldView.contains(x, y) && sprite.willRender(camera),
			interactive: Boolean(sprite.body || sprite.input),
		};
	});
}

test("Ashstripe Badger scrapes snow, respects live motion settings and stays out of saves", async ({
	page,
}, info) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await visitBank(page, 318.8, "clear");
	await expect
		.poll(() => actor(page))
		.toMatchObject({
			name: "Ashstripe Badger",
			x: 152,
			y: 1372,
			width: 16,
			height: 9,
			inFrame: true,
			interactive: false,
		});
	await expect
		.poll(
			() =>
				page.evaluate(() => Reflect.get(window, "badgerFrames")?.slice(0, 3)),
			{ timeout: 30000 },
		)
		.toEqual([sniff, scrape, sniff]);
	const path = info.outputPath("ashstripe-badger-snowbank.png");
	await page.locator("canvas").first().screenshot({ path });
	const hasCreamStripe = await page.evaluate(() => {
		const sprite = Reflect.get(window, "badgerActor");
		const source = sprite.texture.getSourceImage() as HTMLCanvasElement;
		return source
			.getContext("2d")
			?.getImageData(0, 0, 16, 9)
			.data.some((pixel, i) => i % 4 === 0 && pixel === 223);
	});
	expect(hasCreamStripe).toBe(true);
	await page.emulateMedia({ reducedMotion: "reduce" });
	const fixed = await page.evaluate(async () => {
		const view = Reflect.get(window, "badgerActor");
		const history = new Set<string>();
		const frame = () => history.add(view.texture.key);
		view.scene.events.on("postupdate", frame);
		try {
			await new Promise((resolve) => setTimeout(resolve, 6200));
		} finally {
			view.scene.events.off("postupdate", frame);
		}
		return [...history];
	});
	expect(fixed).toEqual([sniff]);
	await button(page, "Pause").click();
	await button(page, "Save progress").click();
	await expect(
		page.getByText("Progress saved.", { exact: true }),
	).toBeVisible();
	expect(
		await page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1")),
	).not.toMatch(/ashstripe|badger/i);
	await button(page, "Return to title").click();
	await expect.poll(() => actor(page)).toBeNull();
	await launchAdventure(page);
	await page.locator('[data-ocid="title.eternal_button"]').click();
	await expect(button(page, "Start fighting")).toBeVisible();
	expect(await actor(page)).toBeNull();
});

for (const { elapsed, weather, inFrame } of [
	{ elapsed: 319, weather: "light_snow", inFrame: true },
	{ elapsed: 319, weather: "blizzard", inFrame: false },
	{ elapsed: 34, weather: "clear", inFrame: false },
]) {
	test(`Ashstripe Badger visibility at ${elapsed}s in ${weather}`, async ({
		page,
	}) => {
		await page.emulateMedia({ reducedMotion: "reduce" });
		await visitBank(page, elapsed, weather);
		await expect.poll(() => actor(page)).toMatchObject({ inFrame, key: sniff });
	});
}
