import { adventure, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Run results leave the background controls out of keyboard navigation", async ({
	page,
}) => {
	await restore(page, {
		hero: { hunger: 0, hp: 1, hungerDamageSec: 19.85 },
		inventory: { berry: 1 },
	});
	const result = page.getByRole("region", { name: "Run results" });
	const restart = result.getByRole("button", { name: "Start a new Adventure" });
	const exit = result.getByRole("button", { name: "Return to title" });
	await expect(result.getByText(/Hunger overcame you/)).toBeVisible();
	await expect(result).toBeFocused();

	const hud = page.locator("[data-hud-hotbar]");
	await expect(hud).toBeVisible();
	await page.keyboard.press("Shift+Tab");
	expect(
		await page.evaluate(() => {
			const focused = document.activeElement;
			return (
				focused === document.body ||
				Boolean(focused?.closest('section[aria-label="Run results"]'))
			);
		}),
	).toBe(true);
	const mute = page.locator('[data-hud-actions] button[aria-label="Mute"]');
	await mute.focus();
	await expect(mute).not.toBeFocused();

	await result.focus();
	await page.keyboard.press("Tab");
	await expect(restart).toBeFocused();
	await page.keyboard.press("Tab");
	await expect(exit).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(adventure(page)).toBeVisible();
	await expect(result).toHaveCount(0);
});
