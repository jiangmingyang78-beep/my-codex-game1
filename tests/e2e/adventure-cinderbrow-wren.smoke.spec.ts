import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const perch = "cinderbrow-wren:perch";
const hop = "cinderbrow-wren:hop";

async function visitCottage(page: Page, elapsed: number, weather: string) {
	await restore(
		page,
		{
			elapsed,
			weather,
			camp: 2,
			hero: { x: 312, y: 386, invulnerableSec: 30 },
		},
		false,
	);
	await page.evaluate((texture) => {
		const factory = Reflect.get(window, "Phaser").GameObjects.GameObjectFactory
			.prototype;
		const image = factory.image;
		factory.image = function (...args: unknown[]) {
			const sprite = image.apply(this, args);
			if (args[2] === texture) Reflect.set(window, "cottageWren", sprite);
			return sprite;
		};
	}, perch);
	await button(page, "Continue Game").click();
	await expect(page.getByText(/Fireside Woods\s+·\s+Storm/)).toBeVisible();
}

function actor(page: Page) {
	return page.evaluate(() => {
		const sprite = Reflect.get(window, "cottageWren");
		if (!sprite?.scene) return null;
		const { name, x, y, width, height } = sprite;
		const camera = sprite.scene.cameras.main;
		return {
			name,
			x,
			y,
			width,
			height,
			key: sprite.texture.key,
			rendered: camera.worldView.contains(x, y) && sprite.willRender(camera),
			interactive: Boolean(sprite.body || sprite.input),
		};
	});
}

// Each hop lasts 0.3 game seconds. Sample every scene update so polling
// from the test process cannot miss a short pose between observations.
async function expectVisibleHop(page: Page) {
	const observed = await page.evaluate((target) => {
		const sprite = Reflect.get(window, "cottageWren");
		const events = sprite.scene.events;
		return new Promise<string | null>((resolve) => {
			const finish = (key: string | null) => {
				clearTimeout(timeout);
				events.off("postupdate", sample);
				resolve(key);
			};
			const sample = () => {
				const camera = sprite.scene.cameras.main;
				if (
					sprite.texture.key === target &&
					camera.worldView.contains(sprite.x, sprite.y) &&
					sprite.willRender(camera)
				) {
					finish(sprite.texture.key);
				}
			};
			const timeout = setTimeout(() => finish(null), 15_000);
			events.on("postupdate", sample);
		});
	}, hop);
	expect(observed).toBe(hop);
}

test("An original daytime wren scouts the cottage and does not enter a save or Eternal", async ({
	page,
}, info) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await visitCottage(page, 32, "clear");
	await expect
		.poll(() => actor(page), { timeout: 15_000 })
		.toMatchObject({
			name: "Cinderbrow Wren",
			width: 13,
			height: 10,
			rendered: true,
			interactive: false,
		});
	await expectVisibleHop(page);
	await page
		.locator("canvas")
		.first()
		.screenshot({ path: info.outputPath("cinderbrow-wren.png") });
	await button(page, "Pause").click();
	await button(page, "Save progress").click();
	const read = () =>
		page.evaluate(() => localStorage.getItem("emberwood-torch:run:v1"));
	await expect
		.poll(async () => JSON.parse((await read())!).state.elapsedSec)
		.toBeGreaterThan(32);
	expect(await read()).not.toMatch(/cinderbrow|wren/i);
	await button(page, "Return to title").click();
	await expect.poll(() => actor(page)).toBeNull();
	await launchAdventure(page);
	await page.locator('[data-ocid="title.eternal_button"]').click();
	await expect(button(page, "Start fighting")).toBeVisible();
	expect(await actor(page)).toBeNull();
});

test("Live reduced motion settles the wren until motion is restored", async ({
	page,
}) => {
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await visitCottage(page, 34, "light_snow");
	await expect.poll(() => actor(page)).not.toBeNull();
	await expectVisibleHop(page);
	await page.emulateMedia({ reducedMotion: "reduce" });
	await expect
		.poll(() => actor(page))
		.toMatchObject({ rendered: true, key: perch, x: 328, y: 364 });
	const poseSet = await page.evaluate(async () => {
		const sprite = Reflect.get(window, "cottageWren");
		const poses = new Set<string>();
		const record = () =>
			poses.add(`${sprite.texture.key}:${sprite.x}:${sprite.y}`);
		sprite.scene.events.on("postupdate", record);
		try {
			await new Promise((resolve) => setTimeout(resolve, 3600));
		} finally {
			sprite.scene.events.off("postupdate", record);
		}
		return [...poses];
	});
	expect(poseSet).toEqual([`${perch}:328:364`]);
	await page.emulateMedia({ reducedMotion: "no-preference" });
	await expectVisibleHop(page);
});

for (const { elapsed, weather } of [
	{ elapsed: 320, weather: "clear" },
	{ elapsed: 32, weather: "blizzard" },
]) {
	test(`The wren stays out of sight at ${elapsed}s in ${weather}`, async ({
		page,
	}) => {
		await visitCottage(page, elapsed, weather);
		await expect
			.poll(() => actor(page), { timeout: 15_000 })
			.toMatchObject({ rendered: false });
	});
}
