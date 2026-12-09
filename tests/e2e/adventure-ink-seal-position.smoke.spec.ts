import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function moveTo(page: Page, key: string, tx: number) {
	await page.keyboard.down(key);
	try {
		await expect
			.poll(() => page.evaluate(() => Reflect.get(window, "sealTestTile")), {
				timeout: 9000,
				intervals: [40],
			})
			.toEqual([tx, 25]);
	} finally {
		await page.keyboard.up(key);
	}
}

test("the Cinnabar Seal badge follows the hero across the four-tile boundary", async ({
	page,
}) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await restore(
		page,
		{
			elapsed: 40,
			weather: "clear",
			hero: { x: 440, y: 408, light: 100, hp: 6 },
		},
		false,
	);
	await page.evaluate(() => {
		const systems = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
		const step = systems.step;
		systems.step = function (...args: unknown[]) {
			const result = step.apply(this, args);
			const hero = this.scene.session?.state.hero;
			if (hero)
				Reflect.set(window, "sealTestTile", [
					Math.floor(hero.x / 16),
					Math.floor(hero.y / 16),
				]);
			return result;
		};
	});
	await button(page, "Continue Game").click();
	const hud = page.locator("[data-hud-ink]");
	for (const [stage, name] of [
		[1, "Faded Verdant"],
		[2, "Severed Azure"],
		[3, "Snuffed Crimson"],
	] as const) {
		const label = hud.getByText(`${stage} · ${name}`, { exact: true });
		await expect
			.poll(
				async () => {
					if (await label.isVisible()) return true;
					await page.keyboard.press("c", { delay: 65 });
					return label.isVisible();
				},
				{ timeout: 9000, intervals: [120] },
			)
			.toBe(true);
	}

	const badge = hud.getByText(/^Cinnabar Seal · (Inside|Outside)$/);
	await expect(badge).toHaveCount(0);
	await expect
		.poll(() => page.evaluate(() => Reflect.get(window, "sealTestTile")))
		.toEqual([27, 25]);
	await page.keyboard.press("z", { delay: 160 });
	await expect(badge).toHaveText("Cinnabar Seal · Inside", { timeout: 5000 });
	await moveTo(page, "ArrowRight", 31);
	await expect(badge).toHaveText("Cinnabar Seal · Inside");
	await moveTo(page, "ArrowRight", 32);
	await expect(badge).toHaveText("Cinnabar Seal · Outside");
	await moveTo(page, "ArrowLeft", 31);
	await expect(badge).toHaveText("Cinnabar Seal · Inside");
	await page.keyboard.press("z", { delay: 160 });
	await expect(badge).toHaveCount(0);
});
