import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const perched = "rimecrest-kestrel:perch";
const scanning = "rimecrest-kestrel:scan";

async function visitLedge(page: Page, elapsed: number, weather: string) {
	await restore(
		page,
		{
			elapsed,
			weather,
			camp: 3,
			hero: { x: 2584, y: 584, light: 100, invulnerableSec: 25 },
		},
		false,
	);
	await page.evaluate((key) => {
		const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
			.prototype;
		const image = factory.image;
		factory.image = function (...args: unknown[]) {
			const sprite = image.apply(this, args);
			if (args[2] === key) Reflect.set(window, "observedKestrel", sprite);
			return sprite;
		};
	}, perched);
	await button(page, "Continue Game").click();
	await expect(page.getByText(/Ice Gorge\s+·\s+Storm/)).toBeVisible({
		timeout: 18_000,
	});
}
function inspect(page: Page) {
	return page.evaluate(() => {
		const bird = Reflect.get(window, "observedKestrel");
		if (!bird?.scene) return null;
		const camera = bird.scene.cameras.main;
		return {
			x: bird.x,
			y: bird.y,
			key: bird.texture.key,
			name: bird.name,
			visible:
				camera.worldView.contains(bird.x, bird.y) && bird.willRender(camera),
			interactive: Boolean(bird.body || bird.input),
		};
	});
}

test("The Rimecrest Kestrel scans its Ice Gorge ledge without entering the save", async ({
	page,
}, info) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await visitLedge(page, 20, "clear");
	await expect
		.poll(() => inspect(page))
		.toMatchObject({
			name: "Rimecrest Kestrel",
			x: 2568,
			y: 556,
			visible: true,
			interactive: false,
		});
	await expect
		.poll(async () => (await inspect(page))?.key, { timeout: 12_000 })
		.toBe(scanning);
	const path = info.outputPath("kestrel-ice-gorge.png");
	await page.locator("canvas").first().screenshot({ path });
	await info.attach("Kestrel on the actual Ice Gorge ledge", {
		path,
		contentType: "image/png",
	});
	await page.emulateMedia({ reducedMotion: "reduce" });
	await expect
		.poll(() => inspect(page))
		.toMatchObject({ visible: true, key: perched });
	await button(page, "Pause").click();
	await button(page, "Save progress").click();
	const read = () =>
		page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1"));
	await expect
		.poll(async () => JSON.parse((await read())!).state.elapsedSec)
		.toBeGreaterThan(20);
	expect(await read()).not.toMatch(/kestrel/i);
	await button(page, "Return to title").click();
	await expect.poll(() => inspect(page)).toBeNull();
});

for (const { label, elapsed, weather, visible } of [
	{
		label: "rests through light snow",
		elapsed: 20,
		weather: "light_snow",
		visible: true,
	},
	{
		label: "shelters in a blizzard",
		elapsed: 20,
		weather: "blizzard",
		visible: false,
	},
	{
		label: "does not perch at night",
		elapsed: 320,
		weather: "clear",
		visible: false,
	},
]) {
	test(`The Rimecrest Kestrel ${label}`, async ({ page }) => {
		await page.emulateMedia({ reducedMotion: "reduce" });
		await visitLedge(page, elapsed, weather);
		await expect
			.poll(() => inspect(page))
			.toMatchObject({ key: perched, visible });
	});
}
