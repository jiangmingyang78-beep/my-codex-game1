import { adventure, button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Low fullness offers food from an actual slot and clears after eating", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await restore(page, { hero: { hunger: 24 }, inventory: { berry: 1 } });
  const warning = page.locator('[data-survival-warning="hunger"]');
  await expect(warning).toHaveText("Low fullness: Use Red Berries (slot 1).");
  await button(page, "Quick slot 1: Red Berries, quantity 1").click();
  await expect(warning).toBeEmpty();
  await expect(button(page, "Quick slot 1: Red Berries, quantity 0")).toBeVisible();
});

test("A fading torch at night points to a carried spare and clears when used", async ({ page }) => {
  await restore(page, { elapsed: 310, hero: { light: 19 }, inventory: { resin_torch: 1 } });
  const warning = page.locator('[data-survival-warning="torch"]');
  await expect(warning).toHaveText("Low torchlight: Use Resin Torch (slot 7).");
  await button(page, "Quick slot 7: Resin Torch, quantity 1").click();
  await expect(warning).toBeEmpty();
});

test("A fatal hunger tick explains what ended the run and how to prepare", async ({ page }) => {
  await restore(page, { hero: { hunger: 0, hp: 1, hungerDamageSec: 19.85 } });
  const result = page.getByRole("region", { name: "Run results" });
  await expect(result.getByText(/Hunger overcame you/)).toBeVisible();
  await expect(result.getByText(/Next run: Carry food in your quick slots/)).toBeVisible();
});

test.describe("Short touch results", () => {
  test.use({ hasTouch: true });
  test("A fatal darkness tick leaves both actions reachable on a short touch screen", async ({ page }) => {
    await restore(page, { elapsed: 310, hero: { light: 0, hp: 1, darknessDamageSec: 4.85 } });
    await page.setViewportSize({ width: 360, height: 230 });
    const result = page.getByRole("region", { name: "Run results" });
    await expect(result.getByText(/Your torch went out/)).toBeVisible();
    await expect(result).toBeFocused();
    await expect.poll(() => result.evaluate(el => el.scrollHeight - el.clientHeight)).toBeGreaterThan(0);
    const restart = result.getByRole("button", { name: "Start a new Adventure" });
    const exit = result.getByRole("button", { name: "Return to title" });
    await page.keyboard.press("Tab");
    await expect(restart).toBeFocused();
    await expect(restart).toBeInViewport({ ratio: 1 });
    await page.keyboard.press("Tab");
    await expect(exit).toBeFocused();
    await expect(exit).toBeInViewport({ ratio: 1 });
    await exit.tap();
    await expect(adventure(page)).toBeVisible();
  });
});
