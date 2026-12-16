import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import {
	type AdventureSceneImage,

	button,
	restore,
} from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function visitPerch(page: Page, elapsed: number, weather: string) {
	await restore(
		page,
		{
			elapsed,
			weather,
			hero: { x: 888, y: 1192, light: 100, invulnerableSec: 40 },
		},
		false,
	);
	await page.evaluate(() => {
		const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
			.prototype;
		const image = factory.image;
		const probes: unknown[] = [];
		Reflect.set(window, "rosepineGrosbeakProbe", probes);
		factory.image = function (...args: unknown[]) {
			const sprite = image.apply(this, args);
			if (args[2] === "rosepine-grosbeak:perch") probes.push(sprite);
			return sprite;
		};
	});
	await button(page, "Continue Game").click();
	await expect(page.locator("[data-hud-clock]")).toContainText(
		"Frozen Brook Logging Camp",
		{
			timeout: 18_000,
		},
	);
}

function birds(page: Page) {
	return page.evaluate(() =>
		Reflect.get(window, "rosepineGrosbeakProbe")
			.filter((bird: AdventureSceneImage) => bird.scene)
			.map((bird: AdventureSceneImage) => {
				const camera = bird.scene.cameras.main;
				return {
					name: bird.name,
					x: bird.x,
					y: bird.y,
					width: bird.width,
					height: bird.height,
					drawn:
						camera.worldView.contains(bird.x, bird.y) &&
						bird.willRender(camera),
					key: bird.texture.key,
					gameplay: Boolean(bird.body || bird.input),
				};
			}),
	);
}

test("The Rosepine Grosbeak nips a pine bud without entering saves or Eternal", async ({
	page,
}, info) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await visitPerch(page, 80, "clear");
	const expected = [
		{
			name: "Rosepine Grosbeak",
			x: (52 + 0.87) * 16,
			y: 1157,
			width: 17,
			height: 12,
			drawn: true,
			key: "rosepine-grosbeak:perch",
			gameplay: false,
		},
	];
	await expect.poll(() => birds(page), { timeout: 10_000 }).toEqual(expected);
	await page
		.locator("canvas")
		.first()
		.screenshot({
			path: info.outputPath("rosepine-grosbeak-frozen-brook.png"),
		});
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await expect
		.poll(() => birds(page), {
			timeout: 10_000,
			intervals: [80, 105, 125],
		})
		.toEqual([{ ...expected[0], key: "rosepine-grosbeak:nip" }]);
	await page.emulateMedia({ reducedMotion: "reduce" });
	await expect.poll(() => birds(page)).toEqual(expected);
	await button(page, "Pause").click();
	await button(page, "Save progress").click();
	await expect(
		page.getByText("Progress saved.", { exact: true }),
	).toBeVisible();
	expect(
		await page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1")),
	).not.toMatch(/grosbeak/i);
	await button(page, "Return to title").click();
	await expect.poll(() => birds(page)).toHaveLength(0);
	await launchAdventure(page);
	await button(page, "Continue Game").click();
	await expect.poll(() => birds(page)).toEqual(expected);
	await button(page, "Pause").click();
	await button(page, "Return to title").click();
	await launchAdventure(page);
	await page.locator('[data-ocid="title.eternal_button"]').click();
	await button(page, "Start fighting").click();
	await expect(button(page, "Pause")).toBeVisible({ timeout: 18_000 });
	expect(await birds(page)).toHaveLength(0);
});

for (const [elapsed, weather, drawn] of [
	[80, "light_snow", true],
	[80, "blizzard", false],
	[320, "clear", false],
] as const) {
	test(`Grosbeak render state at ${elapsed}s in ${weather}`, async ({
		page,
	}) => {
		await visitPerch(page, elapsed, weather);
		await expect
			.poll(
				async () =>
					(await birds(page)).map((bird: { drawn: boolean }) => bird.drawn),
				{ timeout: 12_000 },
			)
			.toEqual([drawn]);
	});
}
