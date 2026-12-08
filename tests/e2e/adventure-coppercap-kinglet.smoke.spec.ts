import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function visitPine(page: Page, elapsed: number, weather: string) {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await restore(
		page,
		{
			camp: 3,
			elapsed,
			weather,
			hero: { x: 920, y: 280, light: 100, invulnerableSec: 40 },
		},
		false,
	);
	await page.evaluate(() => {
		const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
			.prototype;
		const image = factory.image;
		const kinglets: AdventureSceneImage[] = [];
		Reflect.set(window, "testCoppercapKinglets", kinglets);
		factory.image = function (...args: unknown[]) {
			const actor = image.apply(this, args);
			if (args[2] === "coppercap-kinglet:perch") kinglets.push(actor);
			return actor;
		};
	});
	await button(page, "Continue Game").click();
	await expect(page.locator("[data-hud-clock]")).toContainText("Old Mill", {
		timeout: 20000,
	});
}

function sighting(page: Page) {
	return page.evaluate(() => {
		const kinglets: AdventureSceneImage[] = Reflect.get(
			window,
			"testCoppercapKinglets",
		);
		return kinglets
			.filter((kinglet) => kinglet.scene)
			.map((kinglet) => {
				const camera = kinglet.scene.cameras.main;
				return {
					name: kinglet.name,
					drawn:
						camera.worldView.contains(kinglet.x, kinglet.y) &&
						kinglet.willRender(camera),
					x: kinglet.x,
					y: kinglet.y,
					texture: kinglet.texture.key,
					gameplay: Boolean(kinglet.body || kinglet.input),
				};
			});
	});
}

test("The Coppercap Kinglet hovers next to a pine at Old Mill and stays out of the Adventure save", async ({
	page,
}, info) => {
	await visitPine(page, 40, "clear");
	const still = {
		name: "Coppercap Kinglet",
		drawn: true,
		x: 902,
		y: 268,
		texture: "coppercap-kinglet:perch",
		gameplay: false,
	};
	await expect.poll(() => sighting(page)).toEqual([still]);
	await page
		.locator("canvas")
		.first()
		.screenshot({ path: info.outputPath("coppercap-kinglet.png") });
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await expect
		.poll(() => sighting(page), { timeout: 12000, intervals: [90, 117] })
		.toEqual([{ ...still, y: 265, texture: "coppercap-kinglet:hover" }]);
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
	expect(saved).not.toMatch(/coppercap[- ]kinglet/i);
});

for (const [elapsed, weather, drawn, label] of [
	[40, "light_snow", true, "visits in light snow"],
	[40, "blizzard", false, "shelters in a blizzard"],
	[325, "clear", false, "shelters at night"],
] as const) {
	test(`The Coppercap Kinglet ${label}`, async ({ page }) => {
		await visitPine(page, elapsed, weather);
		await expect
			.poll(() => sighting(page))
			.toMatchObject([{ name: "Coppercap Kinglet", drawn, gameplay: false }]);
	});
}
