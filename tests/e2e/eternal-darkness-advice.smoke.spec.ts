import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function measureArenaTorch(page: Page) {
	return page.evaluate(() => {
		const { session } = Reflect.get(window, "darknessTestScene");
		const { hero } = session.state;
		const { campfire, tileSize } = session.sys.world;
		const input = {
			moveX: 0,
			moveY: 0,
			attackPressed: false,
			interactPressed: false,
			dashPressed: false,
			pausePressed: false,
			itemId: null,
		};
		Object.assign(hero, {
			x: campfire.x + 11 * tileSize,
			y: campfire.y,
			light: 50,
			darknessDamageSec: 0,
			invulnerableSec: 2,
		});
		for (let tick = 0; tick < 20; tick++) session.advance(0.05, input);
		const drain = 50 - hero.light;
		Object.assign(hero, { x: campfire.x, y: campfire.y, light: 50 });
		for (let tick = 0; tick < 20; tick++) session.advance(0.05, input);
		return { drain, refill: hero.light - 50 };
	});
}

async function stageEmptyTorch(page: Page) {
	await page.evaluate(() => {
		const { session } = Reflect.get(window, "darknessTestScene");
		const { campfire, tileSize } = session.sys.world;
		const { zeroDamageIntervalSec } = session.sys.data.balance.stats.light;
		Object.assign(session.state.hero, {
			x: campfire.x + 11 * tileSize,
			y: campfire.y,
			hp: 1,
			light: 0,
			invulnerableSec: 0,
			darknessDamageSec: zeroDamageIntervalSec,
		});
	});
}

test("Eternal darkness defeat names the arena fire and recommends only missing lantern gear", async ({
	page,
}) => {
	await page.goto("/");
	await launchAdventure(page);
	await expect
		.poll(() => page.evaluate(() => Boolean(Reflect.get(window, "Phaser"))))
		.toBe(true);
	await page.evaluate(() => {
		const proto = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
		const step = proto.step;
		proto.step = function (...args: unknown[]) {
			if (this.scene.session?.eternal)
				Reflect.set(window, "darknessTestScene", this.scene);
			return step.apply(this, args);
		};
	});
	await page.locator('[data-ocid="title.eternal_button"]').click();
	const panel = page.getByRole("region", { name: "Eternal Mode loadout" });
	const result = page.getByRole("region", { name: "Run results" });
	const refill = "Refill your torch at the arena campfire.";
	const start = async () => {
		await button(page, "Start fighting").click();
		await expect(page.locator("[data-hud-clock]")).toContainText(
			"Survived 00:",
		);
	};

	await start();
	const unassisted = await measureArenaTorch(page);
	expect(unassisted.drain).toBeGreaterThan(0);
	expect(unassisted.refill).toBeGreaterThan(0);
	await stageEmptyTorch(page);
	await expect(result.getByText(/Your torch went out/)).toBeVisible();
	await expect(result).toBeFocused();
	await expect(result).toContainText(
		`Next run: Choose an Iron Lantern to slow torch drain. ${refill}`,
	);

	await result.getByRole("button", { name: "Play Eternal again" }).click();
	const lantern = panel.getByRole("button", { name: /^Iron Lantern\b/ });
	await lantern.click();
	await expect(lantern).toHaveAttribute("aria-pressed", "true");
	await start();
	const assisted = await measureArenaTorch(page);
	expect(assisted.drain / unassisted.drain).toBeCloseTo(0.75, 8);
	expect(assisted.refill).toBeCloseTo(unassisted.refill, 8);
	await stageEmptyTorch(page);
	await expect(result.getByText(/Your torch went out/)).toBeVisible();
	await expect(result).toContainText(`Next run: ${refill}`);
	await expect(result).not.toContainText("Choose an Iron Lantern");
});
