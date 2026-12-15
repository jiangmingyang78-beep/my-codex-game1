import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

function countHiddenWrites(page: Page) {
  return page.evaluate(async () => {
    const status = document.querySelector<HTMLElement>(".coverage-status")!;
    const control = document.querySelector<HTMLElement>(
      ".adventure-coverage-touch",
    )!;
    const { get, set } = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "hidden",
    )!;
    const calls = [0, 0];
    const elements = [status, control];
    for (const [i, element] of elements.entries())
      Object.defineProperty(element, "hidden", {
        configurable: true,
        get,
        set(value: boolean) {
          calls[i]++;
          set!.call(element, value);
        },
      });
    try {
      for (let i = 0; i < 24; i++)
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve()),
        );
    } finally {
      for (const element of elements) Reflect.deleteProperty(element, "hidden");
    }
    return calls;
  });
}

test("Adventure coverage does not rewrite unchanged visibility every frame", async ({
  page,
}) => {
  await restore(page, {
    elapsed: 60,
    weather: "clear",
    hero: { x: 872, y: 360, light: 100, invulnerableSec: 40 },
    camp: 2,
    inventory: { relay_kit: 1 },
  });
  const status = page.locator(".coverage-status");
  const touch = page.locator(".adventure-coverage-touch");
  await expect(status).toHaveJSProperty("hidden", true);
  await expect(touch).toHaveJSProperty("hidden", false);
  await expect(touch).toHaveAttribute("aria-pressed", "false");
  expect(await countHiddenWrites(page)).toEqual([0, 0]);

  await page.keyboard.press("h");
  await expect(status).toBeVisible();
  await expect(status).toHaveText("Light coverage · H");
  expect(await countHiddenWrites(page)).toEqual([0, 0]);
  await button(page, "Pause").click();
  await expect(status).toHaveJSProperty("hidden", true);
  await expect(touch).toHaveJSProperty("hidden", true);
  expect(await countHiddenWrites(page)).toEqual([0, 0]);
  await button(page, "Resume").click();
  await expect(status).toBeVisible();
  await expect(touch).toHaveJSProperty("hidden", false);
  await page.keyboard.press("h");
  await expect(status).toHaveText("Coverage off · H");
  expect(await countHiddenWrites(page)).toEqual([0, 0]);
});

test.describe("Light coverage touch toggle", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

  test("reports pinned coverage when tapped and after pausing", async ({ page }) => {
    await restore(page, {
      elapsed: 60,
      weather: "clear",
      hero: { x: 872, y: 360, light: 100, invulnerableSec: 40 },
      camp: 2,
      inventory: { relay_kit: 1 },
    });
    const toggle = page.getByRole("button", { name: "Coverage", exact: true });
    const status = page.locator(".coverage-status");
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await toggle.tap();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(status).toContainText("Light coverage");
    await button(page, "Pause").tap();
    await expect(toggle).toHaveCount(0);
    await button(page, "Resume").tap();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await toggle.tap();
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(status).toContainText("Coverage off");
  });
});
