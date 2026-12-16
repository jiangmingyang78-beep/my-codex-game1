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
			hero: { x: 1832, y: 1144, light: 100, invulnerableSec: 40 },
		},
		false,
	);
	await page.evaluate(() => {
		const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
			.prototype;
		const image = factory.image;
		const moles: AdventureSceneImage[] = [];
		Reflect.set(window, "testRosewhiskerSnowMoles", moles);
		factory.image = function (...args: unknown[]) {
			const actor = image.apply(this, args);
			if (args[2] === "rosewhisker-snow-mole:peek") moles.push(actor);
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
		const moles: AdventureSceneImage[] = Reflect.get(
			window,
			"testRosewhiskerSnowMoles",
		);
		return moles
			.filter((mole) => mole.scene)
			.map((mole) => {
				const camera = mole.scene.cameras.main;
				return {
					name: mole.name,
					drawn:
						camera.worldView.contains(mole.x, mole.y) &&
						mole.willRender(camera),
					x: mole.x,
					y: mole.y,
					texture: mole.texture.key,
					gameplay: Boolean(mole.body || mole.input),
				};
			});
	});
}

test("The Rosewhisker Snow Mole peeks from the Hollow bank and stays out of the Adventure save", async ({
	page,
}, info) => {
	await visitHollow(page, 40, "clear");
	const still = {
		name: "Rosewhisker Snow Mole",
		drawn: true,
		x: 1784,
		y: 1164,
		texture: "rosewhisker-snow-mole:peek",
		gameplay: false,
	};
	await expect.poll(() => sighting(page)).toEqual([still]);
	await page
		.locator("canvas")
		.first()
		.screenshot({ path: info.outputPath("rosewhisker-snow-mole.png") });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await expect
		.poll(() => sighting(page), { timeout: 12000, intervals: [90, 117] })
		.toEqual([{ ...still, texture: "rosewhisker-snow-mole:tuck" }]);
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
	expect(saved).not.toMatch(/rosewhisker[- ]snow[- ]mole/i);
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
	test(`The Rosewhisker Snow Mole ${label}`, async ({ page }) => {
		await visitHollow(page, elapsed, weather);
		await expect
			.poll(() => sighting(page))
			.toMatchObject([
				{ name: "Rosewhisker Snow Mole", drawn, gameplay: false },
			]);
	});
}
