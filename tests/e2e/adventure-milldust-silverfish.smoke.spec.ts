import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const still = "milldust-silverfish:still";
const creep = "milldust-silverfish:creep";
const saveKey = "emberwood-torch:run:v1";

async function visitMill(page: Page, elapsed: number, reduced = false) {
	await page.emulateMedia({
		reducedMotion: reduced ? "reduce" : "no-preference",
	});
	await restore(
		page,
		{
			elapsed,
			camp: 3,
			weather: "clear",
			hero: { x: 1008, y: 442, light: 100, invulnerableSec: 30 },
		},
		false,
	);
	await page.evaluate((key) => {
		const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
			.prototype;
		const add = factory.image;
		factory.image = function (...args: unknown[]) {
			const actor = add.apply(this, args);
			if (args[2] === key) {
				Reflect.set(window, "milldustActor", actor);
				const poses = new Set<string>();
				Reflect.set(window, "milldustPoses", poses);
				actor.scene.events.on("postupdate", () => {
					if (actor.visible) poses.add(actor.texture.key);
				});
			}
			return actor;
		};
	}, still);
	await button(page, "Continue Game").click();
	await expect(button(page, "Pause")).toBeVisible();
}

const insect = (page: Page) =>
	page.evaluate(() => {
		const actor = Reflect.get(window, "milldustActor");
		if (!actor?.scene) return null;
		const { name, width, height, x, y } = actor;
		const camera = actor.scene.cameras.main;
		return {
			name,
			width,
			height,
			x,
			y,
			rendered: camera.worldView.contains(x, y) && actor.willRender(camera),
			interactive: Boolean(actor.input || actor.body),
		};
	});

test("Milldust Silverfish creeps beside the Old Mill wall at night and never enters a save", async ({
	page,
}, info) => {
	await visitMill(page, 320);
	await expect
		.poll(() => insect(page), { timeout: 18_000 })
		.toMatchObject({
			name: "Milldust Silverfish",
			x: 984,
			y: 441.6,
			width: 11,
			height: 7,
			rendered: true,
			interactive: false,
		});
	await expect
		.poll(() => page.evaluate(() => [...Reflect.get(window, "milldustPoses")]))
		.toEqual(expect.arrayContaining([still, creep]));
	const screenshot = info.outputPath("milldust-silverfish-night.png");
	await page.locator("canvas").first().screenshot({ path: screenshot });
	await button(page, "Pause").click();
	await button(page, "Save progress").click();
	const item = () => page.evaluate((key) => localStorage.getItem(key), saveKey);
	await expect
		.poll(async () => JSON.parse((await item())!).state.elapsedSec)
		.toBeGreaterThan(320);
	expect(await item()).not.toMatch(/milldust|silverfish/i);
	await button(page, "Return to title").click();
	await expect.poll(() => insect(page)).toBeNull();

	await launchAdventure(page);
	await page.locator('[data-ocid="title.eternal_button"]').click();
	await button(page, "Start fighting").click();
	await expect(button(page, "Pause")).toBeVisible();
	expect(await insect(page)).toBeNull();
});

test("Reduced motion rests the Milldust Silverfish", async ({ page }) => {
	await visitMill(page, 320, true);
	await expect
		.poll(() => insect(page), { timeout: 18_000 })
		.toMatchObject({ rendered: true });
	expect(
		await page.evaluate(async () => {
			await new Promise((resolve) => setTimeout(resolve, 3100));
			return [...Reflect.get(window, "milldustPoses")];
		}),
	).toEqual([still]);
});

test("Daylight hides the Milldust Silverfish inside the Old Mill", async ({
	page,
}) => {
	await visitMill(page, 24);
	await expect
		.poll(() => insect(page), { timeout: 18_000 })
		.toMatchObject({ rendered: false });
});
