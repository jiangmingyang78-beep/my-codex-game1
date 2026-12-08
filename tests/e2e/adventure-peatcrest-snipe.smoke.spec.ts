import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function visitBog(page: Page, elapsed: number, weather: string) {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await restore(
		page,
		{
			camp: 3,
			elapsed,
			weather,
			hero: { x: 2056, y: 408, light: 100, invulnerableSec: 40 },
		},
		false,
	);
	await page.evaluate(() => {
		const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
			.prototype;
		const image = factory.image;
		const snipes: AdventureSceneImage[] = [];
		Reflect.set(window, "testPeatcrestSnipes", snipes);
		factory.image = function (...args: unknown[]) {
			const actor = image.apply(this, args);
			if (args[2] === "peatcrest-snipe:watch") snipes.push(actor);
			return actor;
		};
	});
	await button(page, "Continue Game").click();
	await expect(page.locator("[data-hud-clock]")).toContainText(
		"Shadowed Frost Bog",
		{
			timeout: 20000,
		},
	);
}

function sighting(page: Page) {
	return page.evaluate(() => {
		const snipes: AdventureSceneImage[] = Reflect.get(
			window,
			"testPeatcrestSnipes",
		);
		return snipes
			.filter((snipe) => snipe.scene)
			.map((snipe) => {
				const camera = snipe.scene.cameras.main;
				return {
					name: snipe.name,
					drawn:
						camera.worldView.contains(snipe.x, snipe.y) &&
						snipe.willRender(camera),
					x: snipe.x,
					y: snipe.y,
					texture: snipe.texture.key,
					gameplay: Boolean(snipe.body || snipe.input),
				};
			});
	});
}

test("The Peatcrest Snipe probes the Shadowed Frost Bog bank and stays out of the Adventure save", async ({
	page,
}, info) => {
	await visitBog(page, 40, "clear");
	const still = {
		name: "Peatcrest Snipe",
		drawn: true,
		x: 2088,
		y: 428,
		texture: "peatcrest-snipe:watch",
		gameplay: false,
	};
	await expect.poll(() => sighting(page)).toEqual([still]);
	await page
		.locator("canvas")
		.first()
		.screenshot({ path: info.outputPath("peatcrest-snipe.png") });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await expect
		.poll(() => sighting(page), { timeout: 12000, intervals: [90, 117] })
		.toEqual([{ ...still, texture: "peatcrest-snipe:probe" }]);
	await expect
		.poll(() => sighting(page), { timeout: 12000, intervals: [90, 117] })
		.toEqual([{ ...still, x: 2090, texture: "peatcrest-snipe:step" }]);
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
	expect(saved).not.toMatch(/peatcrest[- ]snipe/i);
});

for (const [elapsed, weather, drawn, label] of [
	[40, "light_snow", true, "visits in light snow"],
	[40, "blizzard", false, "shelters in a blizzard"],
	[325, "clear", false, "shelters at night"],
] as const) {
	test(`The Peatcrest Snipe ${label}`, async ({ page }) => {
		await visitBog(page, elapsed, weather);
		await expect
			.poll(() => sighting(page))
			.toMatchObject([{ name: "Peatcrest Snipe", drawn, gameplay: false }]);
	});
}
