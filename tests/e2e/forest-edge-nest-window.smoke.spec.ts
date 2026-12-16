import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";

test("An actual south-mooring flight shows when to watch and when it has ended", async ({ page }) => {
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key)!);
    state.day = 7;
    state.player = { x: 6, y: 17 };
    state.water.nest.berth = "south";
    localStorage.setItem(key, JSON.stringify(state));
  }, key);
  await page.reload();
  const landmarks = () => page.locator("summary").filter({ hasText: "River landmarks" }).click();
  const south = page.getByRole("button", { name: "South reed point", exact: true });
  const north = page.getByRole("button", { name: "North gravel shoal", exact: true });
  await landmarks();
  await expect(south).not.toHaveAccessibleDescription(/nest birds/i);
  await page.getByRole("button", { name: "Wait at the cabin until dusk" }).click();
  await page.getByRole("button", { name: /Sleep until dawn/ }).click();
  await expect(south).toHaveAccessibleDescription(/Watch nest birds 09:31–12:55/);
  await expect(north).not.toHaveAccessibleDescription(/nest birds/i);
  await south.click();
  await page.getByRole("button", { name: "Wait for the nest birds" }).click();
  await expect(page.locator(".forest-clock")).toContainText("Day 8 · 09:31");
  await expect(south).toHaveAccessibleDescription(
    /Nest birds here now · Until 12:55/,
  );
  await expect(north).not.toHaveAccessibleDescription(/nest birds/i);
  await page.getByRole("button", { name: "Watch where the nest birds fly" }).click();
  await expect(page.getByText(/Willow roots give you a handhold/)).toBeVisible();
  await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key)!);
    state.minute = 780;
    localStorage.setItem(key, JSON.stringify(state));
  }, key);
  await page.reload();
  await landmarks();
  await expect(south).toHaveAccessibleDescription(/Nest birds have left/);
  await expect(north).not.toHaveAccessibleDescription(/nest birds/i);
  await expect(page.getByRole("button", { name: "Watch where the nest birds fly" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "High-bank Well", exact: true })).toBeVisible();
});
