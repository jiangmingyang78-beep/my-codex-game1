import { expect, test } from "./browser-fixture";

test("the short ink stamp follows the active stage after a quick restore", async ({
	page,
}) => {
	await page.goto("/");
	await page.locator('[data-ocid="title.adventure_button"]').click();
	await page.locator('[data-ocid="title.new_game_button"]').click();
	const hud = page.locator("[data-hud-ink]");
	const stamp = hud.getByText("SHIFT 1", { exact: true });

	await expect(hud.getByText("0 · Natural")).toBeVisible();
	await page.keyboard.press("c");
	await expect(hud.getByText("1 · Faded Verdant")).toBeVisible();
	await expect(stamp).toBeVisible();
	await expect(stamp).toHaveCSS("animation-name", "ink-hud-stamp", { timeout: 500 });

	await page.keyboard.press("v");
	await expect(hud.getByText("0 · Natural")).toBeVisible();
	await expect(hud.getByText(/^Backlash /)).toBeVisible();
	await expect(stamp).toHaveCount(0);
});

test("reduced motion keeps the ink stamp readable without pulsing", async ({
	page,
}) => {
	await page.emulateMedia({ reducedMotion: "reduce" });
	await page.goto("/");
	await page.locator('[data-ocid="title.adventure_button"]').click();
	await page.locator('[data-ocid="title.new_game_button"]').click();
	const hud = page.locator("[data-hud-ink]");
	const stamp = hud.getByText("SHIFT 1", { exact: true });

	await expect(hud.getByText("0 · Natural")).toBeVisible();
	await page.keyboard.press("c");
	await expect(stamp).toBeVisible();
	await expect(stamp).toHaveCSS("animation-name", "none", { timeout: 500 });
	await expect(hud.getByText("1 · Faded Verdant")).toBeVisible();
	await expect(stamp).toHaveCount(0);
});
