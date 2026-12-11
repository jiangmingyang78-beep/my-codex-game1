import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";

test("South Hollow shoots name the dawn when the existing fruit becomes harvestable", async ({
  page,
}) => {
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  await page.goto("/env.json");
  await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key)!);
    state.day = 3;
    state.minute = 540;
    state.player = { x: 29, y: 17 };
    state.water.habitat.patches.south = { day: 1, stage: "sprout" };
    localStorage.setItem(key, JSON.stringify(state));
  }, slot);
  await page.goto("/forest-edge.html");
  const inspect = page.getByRole("button", { name: "Inspect South Hollow", exact: true });
  const harvest = page.getByRole("button", { name: "Harvest the wild fruit · 3 food", exact: true });
  await inspect.click();
  await expect(page.locator(".forest-log")).toContainText("Ripens at dawn on Day 4.");
  await expect(harvest).toHaveCount(0);
  await page.getByRole("button", { name: "Cabin", exact: true }).click();
  await page.getByRole("button", { name: "Wait at the cabin until dusk", exact: true }).click();
  await page.getByRole("button", { name: "Sleep until dawn", exact: true }).click();
  await expect(page.locator(".forest-clock")).toContainText("Day 4 · 07:00");
  await page.getByText("River landmarks", { exact: true }).click();
  await page.getByRole("button", { name: "South Hollow", exact: true }).click();
  await inspect.click();
  await expect(page.locator(".forest-log")).toContainText("Ripe wild berries");
  await expect(page.locator(".forest-log")).not.toContainText("Ripens at dawn");
  await harvest.click();
  await expect(page.locator(".forest-log")).toContainText("three portions");
  await expect(harvest).toHaveCount(0);
  await page.reload();
  await expect(inspect).toBeVisible();
  await expect(harvest).toHaveCount(0);
});
