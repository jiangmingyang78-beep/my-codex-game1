import { expect, test } from "./browser-fixture";

test("Survival opens and clears its relaxed Return to Ink readout", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/survival.html");
  const badge = page.locator("#survivalInkPolarity");
  await expect(page.locator("#openWorld")).toBeVisible();
  await expect(badge).toBeHidden();
  await expect(async () => {
    await page.keyboard.press("KeyC");
    await expect(badge).toBeVisible({ timeout: 750 });
  }).toPass({ timeout: 20_000, intervals: [800] });
  await expect(badge).toHaveText(/White · Paper|Black · Ink/);
  await page.keyboard.press("KeyZ");
  await expect(badge).toHaveText("Cinnabar");
  await page.keyboard.press("KeyV");
  await expect(badge).toBeHidden();
});
