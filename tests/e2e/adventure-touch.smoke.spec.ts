import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const key = "emberwood-torch:run:v1";
type SavedHero = { x: number; y: number; hunger: number; attackCooldownSec: number };

async function saveHero(page: Page): Promise<SavedHero> {
  const before = await page.evaluate(k => localStorage.getItem(k), key);
  await button(page, "Save progress").tap();
  await expect.poll(() => page.evaluate(k => localStorage.getItem(k), key)).not.toBe(before);
  return page.evaluate(k => JSON.parse(localStorage.getItem(k)!).state.hero, key);
}

test.describe("Touch-only Adventure", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 320 } });

  test("Hold moves the hero; pausing while held clears the input", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "Uses Chromium touch events to hold one pointer");
    await restore(page, { hero: { x: 264, y: 408 } });
    const pad = button(page, "Move right");
    await expect(pad).toBeVisible();
    const rect = (await pad.boundingBox())!;
    expect(rect.height).toBeGreaterThanOrEqual(44);
    const client = await page.context().newCDPSession(page);
    await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, id: 1}] });
    await page.waitForTimeout(350);
    // Pause while the directional pointer is still down.
    await button(page, "Pause").evaluate(el => (el as HTMLButtonElement).click());
    const moved = await saveHero(page);
    expect(moved.x).toBeGreaterThan(270);
    await client.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
    await button(page, "Resume").tap();
    await page.waitForTimeout(250);
    await button(page, "Pause").tap();
    expect((await saveHero(page)).x).toBeCloseTo(moved.x, 1);
  });

  test("Attack taps reach the real combat cooldown", async ({ page }) => {
    await restore(page, {});
    await button(page, "Attack").tap();
    await page.waitForTimeout(85);
    await button(page, "Pause").evaluate(el => (el as HTMLButtonElement).click());
    expect((await saveHero(page)).attackCooldownSec).toBeGreaterThan(0);
  });

  test("Dash taps spend the normal fullness cost and move the hero", async ({ page }) => {
    await restore(page, { hero: { x: 264, y: 408, facingX: 1, facingY: 0, hunger: 80 } });
    await button(page, "Dash").tap();
    await page.waitForTimeout(350);
    await button(page, "Pause").tap();
    const hero = await saveHero(page);
    expect(hero.hunger).toBeLessThan(78);
    expect(hero.hunger).toBeGreaterThan(75);
    expect(hero.x).toBeGreaterThan(271);
  });

  test("Pause explains touch controls without hiding the keyboard mapping", async ({ page }) => {
    await restore(page, {});
    await button(page, "Pause").tap();
    await expect(page.locator("[data-adventure-touch]")).toHaveCount(0);
    await page.locator("summary").filter({ hasText: "Controls" }).tap();
    await expect(
      page.getByText("Tap Attack or hold it to keep swinging. Tap Dash."),
    ).toBeVisible();
    await expect(page.getByText("WASD / Arrow keys")).toBeVisible();
  });
});

test("Desktop does not get the touch overlay", async ({ page }) => {
  await restore(page, {});
  await expect(page.locator("[data-adventure-touch]")).toBeHidden();
});
