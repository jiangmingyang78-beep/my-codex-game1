import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import {
	type AdventureSceneImage,

	button,
	restore,
} from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function visitHollow(page: Page, elapsed: number, weather: string) {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await restore(
		page,
		{
			camp: 3,
			elapsed,
			weather,
			hero: { x: 1920, y: 1116, light: 100, invulnerableSec: 40 },
		},
		false,
	);
	await page.evaluate(() => {
		const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
			.prototype;
		const image = factory.image;
		const moose: AdventureSceneImage[] = [];
		Reflect.set(window, "testWillowbackMoose", moose);
		factory.image = function (...args: unknown[]) {
			const actor = image.apply(this, args);
			if (args[2] === "willowback-moose:stand") moose.push(actor);
			return actor;
		};
	});
	await button(page, "Continue Game").click();
	await expect(page.locator("[data-hud-clock]")).toContainText(
		"Deadpine Herbalist Hollow",
		{ timeout: 20000 },
	);
}

function sighting(page: Page) {
	return page.evaluate(() => {
		const moose: AdventureSceneImage[] = Reflect.get(
			window,
			"testWillowbackMoose",
		);
		return moose
			.filter((animal) => animal.scene)
			.map((animal) => {
				const camera = animal.scene.cameras.main;
				return {
					name: animal.name,
					drawn:
						camera.worldView.contains(animal.x, animal.y) &&
						animal.willRender(camera),
					x: animal.x,
					y: animal.y,
					texture: animal.texture.key,
					gameplay: Boolean(animal.body || animal.input),
				};
			});
	});
}

test("The Willowback Moose browses on the Hollow snowbank and stays out of the Adventure save", async ({
	page,
}, info) => {
	await visitHollow(page, 40, "clear");
	const still = {
		name: "Willowback Moose",
		drawn: true,
		x: 1984,
		y: 1132,
		texture: "willowback-moose:stand",
		gameplay: false,
	};
	await expect.poll(() => sighting(page)).toEqual([still]);
	await page
		.locator("canvas")
		.first()
		.screenshot({ path: info.outputPath("willowback-moose.png") });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await expect
		.poll(() => sighting(page), { timeout: 12000, intervals: [90, 117] })
		.toEqual([{ ...still, texture: "willowback-moose:browse" }]);
	await page.emulateMedia({ reducedMotion: "reduce" });
	await expect.poll(() => sighting(page)).toEqual([still]);
	await button(page, "Pause").click();
	await button(page, "Save progress").click();
	await expect(
		page.getByText("Progress saved.", { exact: true }),
	).toBeVisible();
	const saved = await page.evaluate(() =>
		localStorage.getItem("emberwood-torch:run:v1"),
	);
	expect(saved).not.toBeNull();
	expect(saved).not.toMatch(/willowback[- ]moose/i);
	await button(page, "Return to title").click();
	await expect.poll(() => sighting(page)).toHaveLength(0);
	await launchAdventure(page);
	await button(page, "Continue Game").click();
	await expect.poll(() => sighting(page)).toEqual([still]);
});

for (const [elapsed, weather, drawn, label] of [
	[40, "light_snow", true, "visits in light snow"],
	[40, "blizzard", false, "shelters in a blizzard"],
	[325, "clear", false, "shelters at night"],
] as const) {
	test(`The Willowback Moose ${label}`, async ({ page }) => {
		await visitHollow(page, elapsed, weather);
		await expect
			.poll(() => sighting(page))
			.toMatchObject([{ name: "Willowback Moose", drawn, gameplay: false }]);
	});
}
