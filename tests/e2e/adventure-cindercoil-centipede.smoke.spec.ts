import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const lampId = "blackened_outpost_lamp_2";
const rest = "cindercoil:rest";
const reach = "cindercoil:scuttle";

async function visitOutpost(page: Page, elapsed: number, weather: string) {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await restore(
		page,
		{
			camp: 3,
			elapsed,
			weather,
			hero: { x: 2632, y: 951, light: 100, invulnerableSec: 60 },
		},
		false,
	);
	await page.evaluate((key) => {
		const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
			.prototype;
		const addImage = factory.image;
		factory.image = function (...args: unknown[]) {
			const sprite = addImage.apply(this, args);
			if (args[2] === key) Reflect.set(window, "testCindercoil", sprite);
			return sprite;
		};
	}, rest);
	await button(page, "Continue Game").click();
	await expect(page.locator("[data-hud-clock]")).toContainText(
		/Blackened Northern Outpost/,
		{
			timeout: 20_000,
		},
	);
}

async function lightLamp(page: Page) {
	const light = page.getByRole("button", {
		name: /Light the brass mirror lamp/,
	});
	await expect(light).toBeVisible();
	// Phaser clears JustDown on keyup, so keep E down until the interaction commits.
	await page.keyboard.down("e");
	try {
		await expect(light).toBeHidden();
	} finally {
		await page.keyboard.up("e");
	}
}

function actor(page: Page) {
	return page.evaluate(() => {
		const sprite = Reflect.get(window, "testCindercoil");
		if (!sprite?.scene) return null;
		const camera = sprite.scene.cameras.main;
		return {
			name: sprite.name,
			width: sprite.width,
			height: sprite.height,
			x: sprite.x,
			y: sprite.y,
			pose: sprite.texture.key,
			interactive: Boolean(sprite.body || sprite.input),
			drawn:
				camera.worldView.contains(sprite.x, sprite.y) &&
				sprite.willRender(camera),
		};
	});
}

test("Lighting the Outpost lamp reveals the Cindercoil, which scuttles beside the light", async ({
	page,
}, info) => {
	await visitOutpost(page, 325, "clear");
	expect((await actor(page))?.drawn ?? false).toBe(false);
	await lightLamp(page);
	const still = {
		name: "Cindercoil Centipede",
		width: 19,
		height: 9,
		x: 2600,
		y: 952,
		pose: rest,
		interactive: false,
		drawn: true,
	};
	await expect.poll(() => actor(page)).toEqual(still);
	await page
		.locator("canvas")
		.first()
		.screenshot({
			path: info.outputPath("cindercoil.png"),
		});
	await page.emulateMedia({ reducedMotion: "no-preference" });
	const poses = await page.evaluate(async () => {
		const sprite = Reflect.get(window, "testCindercoil");
		const poses = new Set<string>();
		const sample = () => poses.add(sprite.texture.key);
		sprite.scene.events.on("postupdate", sample);
		try {
			await new Promise((resolve) => setTimeout(resolve, 4800));
		} finally {
			sprite.scene.events.off("postupdate", sample);
		}
		return [...poses];
	});
	expect(poses).toEqual(expect.arrayContaining([rest, reach]));
	await page.emulateMedia({ reducedMotion: "reduce" });
	await expect.poll(() => actor(page)).toEqual(still);
	await button(page, "Pause").click();
	await button(page, "Save progress").click();
	await expect(
		page.getByText("Progress saved.", { exact: true }),
	).toBeVisible();
	const saved = await page.evaluate(() =>
		localStorage.getItem("emberwood-torch:run:v1"),
	);
	expect(saved).toBeTruthy();
	expect(saved).not.toMatch(/cindercoil|centipede/i);
	expect(JSON.parse(saved ?? "{}").state.changesByObjectId[lampId]?.lit).toBe(
		true,
	);
	await button(page, "Return to title").click();
	await expect.poll(() => actor(page)).toBeNull();
});

for (const [elapsed, weather, drawn] of [
	[325, "light_snow", true],
	[325, "blizzard", false],
	[44, "clear", false],
] as const) {
	test(`Cindercoil visibility by a lit lamp: ${weather} at ${elapsed}s`, async ({
		page,
	}) => {
		await visitOutpost(page, elapsed, weather);
		await lightLamp(page);
		await expect
			.poll(() => actor(page))
			.toMatchObject({
				name: "Cindercoil Centipede",
				drawn,
				interactive: false,
				pose: rest,
			});
	});
}
