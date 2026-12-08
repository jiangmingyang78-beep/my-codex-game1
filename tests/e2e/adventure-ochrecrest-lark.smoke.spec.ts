import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function visitRidge(page: Page, elapsed: number, weather: string) {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await restore(
		page,
		{
			camp: 3,
			elapsed,
			weather,
			hero: { x: 3192, y: 408, light: 100, invulnerableSec: 40 },
		},
		false,
	);
	await page.evaluate(() => {
		const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
			.prototype;
		const image = factory.image;
		const larks: AdventureSceneImage[] = [];
		Reflect.set(window, "testOchrecrestLarks", larks);
		factory.image = function (...args: unknown[]) {
			const actor = image.apply(this, args);
			if (args[2] === "ochrecrest-lark:perch") larks.push(actor);
			return actor;
		};
	});
	await button(page, "Continue Game").click();
	await expect(page.locator("[data-hud-clock]")).toContainText(
		"Frost Ridge Trail",
		{
			timeout: 20000,
		},
	);
}

function sighting(page: Page) {
	return page.evaluate(() => {
		const larks: AdventureSceneImage[] = Reflect.get(
			window,
			"testOchrecrestLarks",
		);
		return larks
			.filter((lark) => lark.scene)
			.map((lark) => {
				const camera = lark.scene.cameras.main;
				return {
					name: lark.name,
					drawn:
						camera.worldView.contains(lark.x, lark.y) &&
						lark.willRender(camera),
					x: lark.x,
					y: lark.y,
					texture: lark.texture.key,
					gameplay: Boolean(lark.body || lark.input),
				};
			});
	});
}

test("The Ochrecrest Lark pecks at the snowy edge of Frost Ridge Trail and stays out of the Adventure save", async ({
	page,
}, info) => {
	await visitRidge(page, 40, "clear");
	const still = {
		name: "Ochrecrest Lark",
		drawn: true,
		x: 3224,
		y: 444,
		texture: "ochrecrest-lark:perch",
		gameplay: false,
	};
	await expect.poll(() => sighting(page)).toEqual([still]);
	await page
		.locator("canvas")
		.first()
		.screenshot({ path: info.outputPath("ochrecrest-lark.png") });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await expect
		.poll(() => sighting(page), { timeout: 12000, intervals: [90, 117] })
		.toEqual([{ ...still, x: 3226, texture: "ochrecrest-lark:peck" }]);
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
	expect(saved).not.toMatch(/ochrecrest[- ]lark/i);
});

for (const [elapsed, weather, drawn, label] of [
	[40, "light_snow", true, "visits in light snow"],
	[40, "blizzard", false, "shelters in a blizzard"],
	[325, "clear", false, "shelters at night"],
] as const) {
	test(`The Ochrecrest Lark ${label}`, async ({ page }) => {
		await visitRidge(page, elapsed, weather);
		await expect
			.poll(() => sighting(page))
			.toMatchObject([{ name: "Ochrecrest Lark", drawn, gameplay: false }]);
	});
}
