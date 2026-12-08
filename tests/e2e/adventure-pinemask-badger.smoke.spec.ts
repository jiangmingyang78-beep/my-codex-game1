import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function visitHollow(page: Page, elapsed: number, weather: string) {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await restore(
		page,
		{
			camp: 3,
			elapsed,
			weather,
			hero: { x: 1946, y: 1022, light: 100, invulnerableSec: 40 },
		},
		false,
	);
	await page.evaluate(() => {
		const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
			.prototype;
		const image = factory.image;
		const badgers: AdventureSceneImage[] = [];
		Reflect.set(window, "testPinemaskBadgers", badgers);
		factory.image = function (...args: unknown[]) {
			const actor = image.apply(this, args);
			if (args[2] === "pinemask-badger:watch") badgers.push(actor);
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
		const badgers: AdventureSceneImage[] = Reflect.get(
			window,
			"testPinemaskBadgers",
		);
		return badgers
			.filter((badger) => badger.scene)
			.map((badger) => {
				const camera = badger.scene.cameras.main;
				return {
					name: badger.name,
					drawn:
						camera.worldView.contains(badger.x, badger.y) &&
						badger.willRender(camera),
					x: badger.x,
					y: badger.y,
					texture: badger.texture.key,
					gameplay: Boolean(badger.body || badger.input),
				};
			});
	});
}

test("The Pinemask Badger sniffs the Hollow snow and stays out of the Adventure save", async ({
	page,
}, info) => {
	await visitHollow(page, 325, "clear");
	const still = {
		name: "Pinemask Badger",
		drawn: true,
		x: 1978,
		y: 1022,
		texture: "pinemask-badger:watch",
		gameplay: false,
	};
	await expect.poll(() => sighting(page)).toEqual([still]);
	await page
		.locator("canvas")
		.first()
		.screenshot({ path: info.outputPath("pinemask-badger.png") });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await expect
		.poll(() => sighting(page), { timeout: 12000, intervals: [90, 117] })
		.toEqual([{ ...still, texture: "pinemask-badger:sniff" }]);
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
	expect(saved).not.toMatch(/pinemask[- ]badger/i);
});

for (const [elapsed, weather, drawn, label] of [
	[325, "light_snow", true, "visits in light snow"],
	[325, "blizzard", false, "shelters in a blizzard"],
	[40, "clear", false, "shelters by day"],
] as const) {
	test(`The Pinemask Badger ${label}`, async ({ page }) => {
		await visitHollow(page, elapsed, weather);
		await expect
			.poll(() => sighting(page))
			.toMatchObject([{ name: "Pinemask Badger", drawn, gameplay: false }]);
	});
}
