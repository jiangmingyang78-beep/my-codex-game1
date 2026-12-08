import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function visitGorge(page: Page, elapsed: number, weather: string) {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await restore(
		page,
		{
			camp: 3,
			elapsed,
			weather,
			hero: { x: 2648, y: 574, light: 100, invulnerableSec: 40 },
		},
		false,
	);
	await page.evaluate(() => {
		const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
			.prototype;
		const image = factory.image;
		const shrikes: AdventureSceneImage[] = [];
		Reflect.set(window, "testGalestripeShrikes", shrikes);
		factory.image = function (...args: unknown[]) {
			const actor = image.apply(this, args);
			if (args[2] === "galestripe-shrike:watch") shrikes.push(actor);
			return actor;
		};
	});
	await button(page, "Continue Game").click();
	await expect(page.locator("[data-hud-clock]")).toContainText("Ice Gorge", {
		timeout: 20000,
	});
}

function sighting(page: Page) {
	return page.evaluate(() => {
		const shrikes: AdventureSceneImage[] = Reflect.get(
			window,
			"testGalestripeShrikes",
		);
		return shrikes
			.filter((shrike) => shrike.scene)
			.map((shrike) => {
				const camera = shrike.scene.cameras.main;
				return {
					name: shrike.name,
					drawn:
						camera.worldView.contains(shrike.x, shrike.y) &&
						shrike.willRender(camera),
					x: shrike.x,
					y: shrike.y,
					texture: shrike.texture.key,
					gameplay: Boolean(shrike.body || shrike.input),
				};
			});
	});
}

test("The Galestripe Shrike bobs on the Ice Gorge snow ledge and stays out of the Adventure save", async ({
	page,
}, info) => {
	await visitGorge(page, 40, "clear");
	const still = {
		name: "Galestripe Shrike",
		drawn: true,
		x: 2616,
		y: 558,
		texture: "galestripe-shrike:watch",
		gameplay: false,
	};
	await expect.poll(() => sighting(page)).toEqual([still]);
	await page
		.locator("canvas")
		.first()
		.screenshot({ path: info.outputPath("galestripe-shrike.png") });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await expect
		.poll(() => sighting(page), { timeout: 12000, intervals: [90, 117] })
		.toEqual([{ ...still, texture: "galestripe-shrike:bob" }]);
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
	expect(saved).not.toMatch(/galestripe[- ]shrike/i);
});

for (const [elapsed, weather, drawn, label] of [
	[40, "light_snow", true, "visits in light snow"],
	[40, "blizzard", false, "shelters in a blizzard"],
	[325, "clear", false, "shelters at night"],
] as const) {
	test(`The Galestripe Shrike ${label}`, async ({ page }) => {
		await visitGorge(page, elapsed, weather);
		await expect
			.poll(() => sighting(page))
			.toMatchObject([{ name: "Galestripe Shrike", drawn, gameplay: false }]);
	});
}
