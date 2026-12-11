import { expect, test } from "./browser-fixture";

const key = "emberwood:forest-edge:v1";

test("both shoals forecast the dawn when the stones next flood or emerge", async ({ page }) => {
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();

  const showCalendar = async () => {
    await page.locator("summary").filter({ hasText: "River landmarks" }).click();
  };
  const north = page.getByRole("button", { name: "North gravel shoal", exact: true });
  const south = page.getByRole("button", { name: "South reed point", exact: true });
  await showCalendar();
  await expect(north).toHaveAccessibleDescription("Stones flooded · Exposed Day 3");
  await expect(south).toHaveAccessibleDescription("Stones flooded · Exposed Day 4");

  await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key)!);
    state.player = { x: 34, y: 5 };
    state.day = 4;
    state.minute = 420;
    localStorage.setItem(key, JSON.stringify(state));
  }, key);
  await page.reload();
  await showCalendar();
  await expect(north).toHaveAccessibleDescription("Stones exposed · Flood at dawn Day 5");
  await expect(south).toHaveAccessibleDescription("Stones exposed · Flood at dawn Day 7");

  await page.getByRole("button", { name: "Cabin", exact: true }).click();
  await page.getByRole("button", { name: "Wait at the cabin until dusk" }).click();
  await page.getByRole("button", { name: /Sleep until dawn/ }).click();
  await expect(page.getByText(/Day 5 · 07:00/)).toBeVisible();
  await expect(north).toHaveAccessibleDescription("Stones flooded · Exposed Day 10");
  await expect(south).toHaveAccessibleDescription("Stones exposed · Flood at dawn Day 7");
});
