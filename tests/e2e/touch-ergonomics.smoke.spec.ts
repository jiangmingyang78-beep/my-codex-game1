import { launchAdventure } from "./launch";
import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

async function settings(page: Page) {
  await button(page, "Pause").click();
  const panel = page.getByRole("region", { name: "Pause menu" });
  await panel.locator("summary").filter({ hasText: "Controls" }).click();
  return panel;
}

test("The touch overlay can be enabled without a coarse pointer and persists after reload", async ({ page }) => {
  await restore(page, {});
  const overlay = page.locator("[data-adventure-touch]");
  await expect(overlay).toBeHidden();
  let panel = await settings(page);
  await panel.getByLabel("Touch controls").selectOption("on");
  await button(page, "Resume").click();
  await expect(button(page, "Attack")).toBeVisible();
  const attackRect = (await button(page, "Attack").boundingBox())!;
  const hotbarRect = (await page.locator("[data-hud-hotbar]").boundingBox())!;
  expect(attackRect.y + attackRect.height).toBeLessThan(hotbarRect.y);
  await page.reload();
  await launchAdventure(page);
  await button(page, "Continue Game").click();
  await expect(button(page, "Attack")).toBeVisible();
  panel = await settings(page);
  await panel.getByLabel("Touch controls").selectOption("off");
  await button(page, "Resume").click();
  await expect(overlay).toBeHidden();
});

test.describe("Touch ergonomics", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 320 } });

  test("The movement side swaps the real control positions", async ({ page }) => {
    await restore(page, {});
    const left = button(page, "Move left");
    const attack = button(page, "Attack");
    const x = async (locator: typeof attack) => (await locator.boundingBox())!.x;
    await expect(attack).toBeVisible();
    expect(await x(left)).toBeLessThan(await x(attack));
    const panel = await settings(page);
    await panel.getByLabel("Movement side").selectOption("right");
    await button(page, "Resume").tap();
    expect(await x(left)).toBeGreaterThan(await x(attack));
  });

  test("Held Attack is still swinging after one normal cooldown, then stops on release", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "Uses Chromium touch events to hold one pointer");
    await page.clock.install();
    await restore(page, {});
    const attack = button(page, "Attack");
    await expect(attack).toBeVisible();
    const box = (await attack.boundingBox())!;
    const client = await page.context().newCDPSession(page);
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1_000));
    await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1}] });
    await page.clock.runFor(1_100);
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    const click = (name: string) => button(page, name).evaluate((element) => element.click());
    await click("Pause");
    const key = "emberwood-torch:run:v1";
    const read = () => page.evaluate(k => JSON.parse(localStorage.getItem(k)!).state.hero.attackCooldownSec, key);
    const save = async () => {
      const before = await page.evaluate(k => localStorage.getItem(k), key);
      await click("Save progress");
      await expect.poll(() => page.evaluate(k => localStorage.getItem(k), key)).not.toBe(before);
    };
    await save();
    expect(await read()).toBeGreaterThan(0);
    await click("Resume");
    await page.clock.runFor(900);
    await click("Pause");
    await save();
    expect(await read()).toBe(0);
  });


  test("Dash shows a live recovery countdown and returns to ready", async ({ page }) => {
    await restore(page, { hero: { hunger: 80 } });
    const dash = button(page, "Dash");
    await expect(dash).toHaveAccessibleDescription("Ready");
    await dash.tap();
    await expect(dash).toHaveAccessibleDescription(/^[0-9.]+ s$/);
    await expect(dash).toHaveAccessibleDescription("Ready", { timeout: 15_000 });
  });

  test("Dash explains low fullness without starting a cooldown", async ({ page }) => {
    await restore(page, { hero: { hunger: 2 } });
    const dash = button(page, "Dash");
    await expect(dash).toHaveAccessibleDescription("Low fullness");
    await dash.tap();
    await expect(dash).toHaveAccessibleDescription("Low fullness");
  });
});
