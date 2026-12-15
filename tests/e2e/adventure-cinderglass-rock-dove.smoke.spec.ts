import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import {
	type AdventureSceneImage,

	button,
	restore,
} from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function visitOutpost(page: Page, elapsed: number, weather: string) {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await restore(
		page,
		{
			camp: 3,
			elapsed,
			weather,
			hero: { x: 2280, y: 840, light: 100, invulnerableSec: 40 },
		},
		false,
	);
	await page.evaluate(() => {
		const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
			.prototype;
		const image = factory.image;
		const doves: AdventureSceneImage[] = [];
		Reflect.set(window, "testCinderglassRockDoves", doves);
		factory.image = function (...args: unknown[]) {
			const actor = image.apply(this, args);
			if (args[2] === "cinderglass-rock-dove:stand") doves.push(actor);
			return actor;
		};
	});
	await button(page, "Continue Game").click();
	await expect(page.locator("[data-hud-clock]")).toContainText(
		"Blackened Northern Outpost",
		{ timeout: 20000 },
	);
}

function sighting(page: Page) {
	return page.evaluate(() => {
		const doves: AdventureSceneImage[] = Reflect.get(
			window,
			"testCinderglassRockDoves",
		);
		return doves
			.filter((dove) => dove.scene)
			.map((dove) => {
				const camera = dove.scene.cameras.main;
				return {
					name: dove.name,
					drawn:
						camera.worldView.contains(dove.x, dove.y) &&
						dove.willRender(camera),
					x: dove.x,
					y: dove.y,
					texture: dove.texture.key,
					gameplay: Boolean(dove.body || dove.input),
				};
			});
	});
}

test("The Cinderglass Rock Dove pecks along the Outpost wall and stays out of the Adventure save", async ({
	page,
}, info) => {
	await visitOutpost(page, 40, "clear");
	const still = {
		name: "Cinderglass Rock Dove",
		drawn: true,
		x: 2232,
		y: 860,
		texture: "cinderglass-rock-dove:stand",
		gameplay: false,
	};
	await expect.poll(() => sighting(page)).toEqual([still]);
	await page
		.locator("canvas")
		.first()
		.screenshot({ path: info.outputPath("cinderglass-rock-dove.png") });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await expect
		.poll(() => sighting(page), { timeout: 12000, intervals: [90, 117] })
		.toEqual([{ ...still, texture: "cinderglass-rock-dove:peck" }]);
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
	expect(saved).not.toMatch(/cinderglass[- ]rock[- ]dove/i);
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
	test(`The Cinderglass Rock Dove ${label}`, async ({ page }) => {
		await visitOutpost(page, elapsed, weather);
		await expect
			.poll(() => sighting(page))
			.toMatchObject([
				{ name: "Cinderglass Rock Dove", drawn, gameplay: false },
			]);
	});
}
