import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test.describe("Short Adventure hotbar", () => {
  test.use({ hasTouch: true });

  test("Nine slots stay in one row; the last item is reachable and usable", async ({ page }) => {
    await restore(page, {
      inventory: { berry: 1, ration: 1, warm_stew: 1, bandage: 1, roast_meat: 1, herb_salve: 1, resin_torch: 1, raw_meat: 1, herb: 1 },
      hero: { hp: 2 },
    });
    await page.setViewportSize({ width: 360, height: 230 });
    const hotbar = page.locator("[data-hud-hotbar]");
    const buttons = hotbar.getByRole("button");
    await expect(buttons).toHaveCount(9);
    const size = await hotbar.evaluate((el) => {
      const slots = [...el.querySelectorAll("button")].map(x => x.getBoundingClientRect());
      return {
        firstY: slots[0].top, lastY: slots[8].top,
        minWidth: Math.min(...slots.map(x => x.width)),
        minHeight: Math.min(...slots.map(x => x.height)),
        overflow: el.scrollWidth - el.clientWidth,
      };
    });
    expect(size.firstY).toBeCloseTo(size.lastY);
    expect(size.minWidth).toBeGreaterThanOrEqual(44);
    expect(size.minHeight).toBeGreaterThanOrEqual(44);
    expect(size.overflow).toBeGreaterThan(0);
    await hotbar.evaluate(el => { el.scrollLeft = el.scrollWidth; });
    const herb = button(page, /^Quick slot 9: .+, quantity 1$/);
    await expect(herb).toBeInViewport({ ratio: 1 });
    await herb.tap();
    await expect(herb).toHaveCount(0);
  });
});

test("A depleted default slot remains identified but cannot be activated", async ({ page }) => {
  await restore(page, { hero: { hunger: 50 }, inventory: { berry: 1 } });
  const full = button(page, "Quick slot 1: Red Berries, quantity 1");
  await expect(full).toBeEnabled();
  await expect(full).toHaveAttribute("aria-keyshortcuts", "1");
  await expect(full).toHaveAttribute("title", "Red Berries · Press 1");
  const empty = button(page, "Quick slot 1: Red Berries, quantity 0");
  await page.keyboard.down("1");
  try {
    await expect(empty).toBeDisabled({ timeout: 12_000 });
  } finally {
    await page.keyboard.up("1");
  }
  await expect(empty).not.toHaveAttribute("aria-keyshortcuts");
  await expect(empty).toHaveAttribute("title", "Red Berries: empty");
});

test("The title previews the actual imported checkpoint before resuming", async ({ page }) => {
  await restore(page, { elapsed: 760, camp: 2 }, false);
  const checkpoint = page.locator("#adventure-checkpoint");
  await expect(checkpoint).toContainText("Saved checkpoint: Night 2");
  await expect(checkpoint).toContainText("Campfire Lv. 2");
  await expect(checkpoint).toContainText("Ember Seals 0/2");
  const resume = button(page, "Continue Game");
  await expect(resume).toHaveAccessibleDescription(/Saved checkpoint: Night 2/);
  await resume.click();
  await expect(page.locator("[data-hud-clock]")).toContainText("Night 2");
});

test("A resumed run does not present its partial kill count as a lifetime total", async ({ page }) => {
  await restore(page, { hero: { hp: 1, hunger: 0, hungerDamageSec: 19.85 } });
  const result = page.getByRole("region", { name: "Run results" });
  await expect(result.getByText("Enemies defeated since loading", { exact: true })).toBeVisible();
  await expect(result.getByText("Enemies defeated", { exact: true })).toHaveCount(0);
});
