import type { Page } from "@playwright/test";
import {
	type AdventureSceneImage,
	button,
	restore,
} from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const rest = "cinderseam-earwig:rest";
const step = "cinderseam-earwig:step";
const x = (172 + 0.52) * 16;
const y = (66 + 0.64) * 16;

async function visit(page: Page, elapsed: number, weather = "clear") {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await restore(
		page,
		{
			camp: 3,
			elapsed,
			weather,
			hero: { x: 2728, y: 1064, light: 100, invulnerableSec: 40 },
		},
		false,
	);
	await page.evaluate((key) => {
		const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
			.prototype;
		const create = factory.image;
		factory.image = function (...args: unknown[]) {
			const actor = create.apply(this, args);
			if (args[2] === key) Reflect.set(window, "cinderseamActor", actor);
			return actor;
		};
	}, rest);
	await button(page, "Continue Game").click();
	await expect(page.locator("[data-hud-clock]")).toContainText(
		"Blackened Northern Outpost",
		{ timeout: 20_000 },
	);
}

const read = (page: Page) =>
	page.evaluate(() => {
		const sprite = Reflect.get(
			window,
			"cinderseamActor",
		) as AdventureSceneImage;
		if (!sprite?.scene) return null;
		const camera = sprite.scene.cameras.main;
		return {
			name: sprite.name,
			x: sprite.x,
			y: sprite.y,
			pose: sprite.texture.key,
			drawn:
				camera.worldView.contains(sprite.x, sprite.y) &&
				sprite.willRender(camera),
			interactive: Boolean(sprite.body || sprite.input),
		};
	});

test("The Cinderseam Earwig scurries from a seam and stays cosmetic", async ({
	page,
}, info) => {
	await visit(page, 325);
	const still = {
		name: "Cinderseam Earwig",
		x,
		y,
		pose: rest,
		drawn: true,
		interactive: false,
	};
	await expect.poll(() => read(page)).toEqual(still);
	await page.emulateMedia({ reducedMotion: "no-preference" });
	const movement = await page.evaluate(async () => {
		const s = Reflect.get(window, "cinderseamActor") as AdventureSceneImage;
		const pos = new Set<number>();
		const poses = new Set<string>();
		const sample = () => {
			pos.add(s.x);
			poses.add(s.texture.key);
		};
		s.scene.events.on("postupdate", sample);
		try {
			await new Promise((resolve) => setTimeout(resolve, 6800));
		} finally {
			s.scene.events.off("postupdate", sample);
		}
		return { min: Math.min(...pos), max: Math.max(...pos), poses: [...poses] };
	});
	expect(movement).toMatchObject({ min: x - 5, max: x });
	expect(movement.poses.sort()).toEqual([rest, step]);
	await page.emulateMedia({ reducedMotion: "reduce" });
	await expect.poll(() => read(page)).toEqual(still);
	await page
		.locator("canvas")
		.first()
		.screenshot({
			path: info.outputPath("cinderseam-earwig.png"),
		});
	await button(page, "Pause").click();
	await button(page, "Save progress").click();
	await expect(
		page.getByText("Progress saved.", { exact: true }),
	).toBeVisible();
	const save = await page.evaluate(() =>
		localStorage.getItem("emberwood-torch:run:v1"),
	);
	expect(save).not.toMatch(/cinderseam|earwig/i);
});

for (const [elapsed, weather] of [
	[40, "clear"],
	[325, "blizzard"],
] as const) {
	test(`The Cinderseam Earwig hides at ${elapsed}s in ${weather}`, async ({
		page,
	}) => {
		await visit(page, elapsed, weather);
		await expect
			.poll(() => read(page))
			.toMatchObject({ x, y, drawn: false, interactive: false });
	});
}
