import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function reachInk(page: Page) {
	await restore(page, {
		elapsed: 390,
		weather: "clear",
		hero: { x: 440, y: 408, light: 0, hp: 6, invulnerableSec: 25 },
		inventory: { wood: 2 },
	});
	const hud = page.locator("[data-hud-ink]");
	const rift = page.getByRole("button", { name: /Harvest Ink Rift/ });
	await expect(hud.getByText("0 · Natural")).toBeVisible();
	await expect(rift).toHaveCount(0);
	for (const [stage, name] of [
		[1, "Faded Verdant"],
		[2, "Severed Azure"],
		[3, "Snuffed Crimson"],
		[4, "Return to Ink"],
	] as const) {
		const label = hud.getByText(`${stage} · ${name}`, { exact: true });
		await expect
			.poll(
				async () => {
					if (await label.isVisible()) return true;
					await page.keyboard.press("c");
					return label.isVisible();
				},
				{ timeout: 9000, intervals: [120] },
			)
			.toBe(true);
	}
	await expect(hud).toContainText("Rift Ready");
	await expect(rift).toBeVisible();
	return rift;
}

async function save(page: Page) {
	await button(page, "Pause").click();
	await button(page, "Save progress").click();
	await expect(
		page.getByRole("region", { name: "Pause menu" }).getByRole("status"),
	).toHaveText("Progress saved.");
	return page.evaluate(() => {
		const raw = localStorage.getItem("emberwood-torch:run:v1");
		if (!raw) throw new Error("Missing Adventure checkpoint");
		return JSON.parse(raw);
	});
}

test.use({ hasTouch: true, reducedMotion: "reduce" });

test("the Ink Rift interaction button works on touch and retires after the harvest", async ({
	page,
}) => {
	const rift = await reachInk(page);
	await rift.tap();
	await expect(rift).toHaveCount(0);
	const state = await save(page);
	expect(state.state.inventory.wood).toBe(4);
	expect(state.state.hero.light).toBeGreaterThan(20);
	expect(state.ink.scars).toContain("27,25");
});

test("E harvests the shown rift once, and the spent tile stays spent on reload", async ({
	page,
}) => {
	const rift = await reachInk(page);
	await page.keyboard.press("e", { delay: 180 });
	await expect(rift).toHaveCount(0);
	await page.keyboard.press("e", { delay: 180 });
	const state = await save(page);
	expect(state.state.inventory.wood).toBe(4);
	expect(state.state.hero.light).toBeGreaterThan(20);
	expect(state.ink.scars).toContain("27,25");
	await button(page, "Return to title").click();
	await launchAdventure(page);
	await button(page, "Continue Game").click();
	await expect(page.locator("[data-hud-ink]")).toContainText(
		"4 · Return to Ink",
	);
	await expect(rift).toHaveCount(0);
	await page.keyboard.press("e", { delay: 180 });
	expect((await save(page)).state.inventory.wood).toBe(4);
});
