import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";

async function checkpoint(page: Page, day: number, x: number, y: number, minute = 420) {
  await page.evaluate(({ key, day, x, y, minute }) => {
    const state = JSON.parse(localStorage.getItem(key)!);
    Object.assign(state, { day, minute, player: { x, y } });
    if (minute < 1080) state.night = null;
    localStorage.setItem(key, JSON.stringify(state));
  }, { key, day, x, y, minute });
  await page.reload();
}

async function createDeposit(page: Page) {
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  await checkpoint(page, 6, 6, 17);
  await page.getByRole("button", { name: "Wait at the cabin until dusk" }).click();
  await page.getByRole("button", { name: "Sleep until dawn" }).click();
  await expect(page.getByText(/^Day 7 · 07:00/)).toBeVisible();
}

test("Backbay displays the actual collection dates, and its five food is paid only once after reload", async ({ page }) => {
  await createDeposit(page);
  const inspect = page.getByRole("button", { name: "Inspect the drift line and animal signs" });
  const gather = page.getByRole("button", { name: /^Collect return-flow food/ });
  const log = page.locator(".forest-log");
  await checkpoint(page, 9, 31, 16);
  await inspect.click();
  await expect(log).toContainText("Collect in daylight on Days 10–12.");
  await expect(gather).toHaveCount(0);

  await checkpoint(page, 10, 31, 16);
  await inspect.click();
  await expect(log).toContainText("Collect in daylight through Day 12.");
  const food = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).food, key);
  const before = await food();
  await expect(gather).toHaveText(/5 food/);
  await gather.click();
  await expect(log).toHaveText("You gathered 5 food along the drift line.");
  expect(await food()).toBe(before + 5);
  await page.reload();
  await inspect.click();
  await expect(log).toHaveText(/^The drift line has already been gathered\./);
  await expect(gather).toHaveCount(0);
  expect(await food()).toBe(before + 5);
});

test("Backbay tells a player arriving on the last night that the drift expires at dawn", async ({ page }) => {
  await createDeposit(page);
  const inspect = page.getByRole("button", { name: "Inspect the drift line and animal signs" });
  const gather = page.getByRole("button", { name: /^Collect return-flow food/ });
  const log = page.locator(".forest-log");
  await checkpoint(page, 12, 31, 16);
  await inspect.click();
  await expect(log).toContainText("Last chance: collect before dusk.");
  await expect(gather).toBeVisible();

  await checkpoint(page, 12, 6, 17);
  await page.getByRole("button", { name: "Wait at the cabin until dusk" }).click();
  await checkpoint(page, 12, 31, 16, 1424);
  await inspect.click();
  await expect(log).toContainText("The drift will be gone by dawn.");
  await expect(gather).toHaveCount(0);
  await expect(page.getByText(/^Day 13 · 07:00/)).toBeVisible({ timeout: 8_000 });
  await inspect.click();
  await expect(log).toHaveText("Only scattered shells mark this bank.");
  await expect(gather).toHaveCount(0);
});
