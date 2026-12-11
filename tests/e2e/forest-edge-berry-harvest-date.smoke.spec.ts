import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";

async function prepare(page: Page) {
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key)!);
    state.player = { x: 29, y: 12 };
    localStorage.setItem(key, JSON.stringify(state));
  }, key);
  await page.reload();
}

async function readBerries(page: Page) {
  await page.locator("summary").filter({ hasText: "River landmarks" }).click();
  return page.getByRole("button", { name: "Streamside Berries", exact: true });
}

test("streamside berries announce the next real harvest and retain it after reload", async ({ page }) => {
  await prepare(page);
  const berries = await readBerries(page);
  await expect(berries).toHaveAccessibleDescription("Ripe · Gather or leave for birds");
  await page.getByRole("button", { name: /Pick ripe streamside berries/ }).click();
  await expect(berries).toHaveAccessibleDescription("Next harvest Day 4");
  await page.reload();
  await readBerries(page);
  await expect(berries).toHaveAccessibleDescription("Next harvest Day 4");

  await page.getByRole("button", { name: "Cabin", exact: true }).click();
  for (const day of [2, 3, 4]) {
    await page.getByRole("button", { name: "Wait at the cabin until dusk" }).click();
    await page.getByRole("button", { name: /Sleep until dawn/ }).click();
    await expect(page.getByText(new RegExp(`Day ${day} · 07:00`))).toBeVisible();
    if (day < 4) await expect(berries).toHaveAccessibleDescription("Next harvest Day 4");
  }
  await expect(berries).toHaveAccessibleDescription("Ripe · Gather or leave for birds");
  await berries.click();
  await expect(page.getByRole("button", { name: /Pick ripe streamside berries/ })).toBeVisible();
});

test("leaving berries for birds shows the next harvest without offering the old fruit", async ({ page }) => {
  await prepare(page);
  const berries = await readBerries(page);
  await page.getByRole("button", { name: "Leave ripe berries for the birds" }).click();
  await expect(berries).toHaveAccessibleDescription("Left for birds · Next harvest Day 4");
  await expect(page.getByRole("button", { name: /Pick ripe streamside berries/ })).toHaveCount(0);
  await page.reload();
  await readBerries(page);
  await expect(berries).toHaveAccessibleDescription("Left for birds · Next harvest Day 4");
});
