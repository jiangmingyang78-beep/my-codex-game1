import { launchAdventure } from "./launch";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Larger HUD text includes the Adventure Ink readout and shortcuts", async ({
	page,
}) => {
	await page.setViewportSize({ width: 360, height: 640 });
	await page.emulateMedia({ reducedMotion: "reduce" });
	await restore(page, {
		elapsed: 24,
		weather: "clear",
		hero: { hp: 6, light: 100, invulnerableSec: 25 },
	});
	const ink = page.locator("[data-hud-ink]");
	const shortcuts = ink.getByText("[C] Shift Ink", { exact: false });
	const natural = ink.getByText("0 · Natural", { exact: true });
	const currentFonts = () =>
		Promise.all(
			[natural, shortcuts].map((label) =>
				label.evaluate((el) =>
					Number.parseFloat(getComputedStyle(el).fontSize),
				),
			),
		);

	await expect(natural).toBeVisible();
	expect(await currentFonts()).toEqual([11, 10]);
	await button(page, "Pause").click();
	await page.getByText("Display and sound", { exact: true }).click();
	await page.getByRole("checkbox", { name: "Larger HUD text" }).check();
	await button(page, "Resume").click();
	await expect.poll(currentFonts).toEqual([14, 12]);

	for (const name of [
		"1 · Faded Verdant",
		"2 · Severed Azure",
		"3 · Snuffed Crimson",
		"4 · Return to Ink",
	]) {
		const stage = ink.getByText(name, { exact: true });
		await expect
			.poll(
				async () => {
					if (await stage.isVisible()) return true;
					await page.keyboard.press("c");
					return stage.isVisible();
				},
				{ timeout: 9_000, intervals: [120] },
			)
			.toBe(true);
	}
	await page.keyboard.press("z");
	const seal = ink.getByText(/^Cinnabar Seal · (Inside|Outside)$/);
	await expect(seal).toHaveCSS("font-size", "12px");
	await expect(shortcuts).toContainText("[R] Invert");
	for (const width of [360, 320]) {
		await page.setViewportSize({ width, height: 640 });
		expect(await ink.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
			true,
		);
		const box = (await ink.boundingBox())!;
		expect(box.x + box.width).toBeLessThanOrEqual(width);
		expect(box.y + box.height).toBeLessThanOrEqual(640);
	}

	await page.reload();
	await launchAdventure(page);
	await button(page, "Continue Game").click();
	await expect(ink).toBeVisible();
	await expect(shortcuts).toHaveCSS("font-size", "12px");
	await button(page, "Pause").click();
	await page.getByText("Display and sound", { exact: true }).click();
	const large = page.getByRole("checkbox", { name: "Larger HUD text" });
	await expect(large).toBeChecked();
	await large.uncheck();
	await button(page, "Resume").click();
	await expect(shortcuts).toHaveCSS("font-size", "10px");
});
