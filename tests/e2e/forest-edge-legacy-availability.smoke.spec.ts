import { expect, test } from "./browser-fixture";

test("Forest Edge explains when a legacy can start and what qualifies", async ({ page }) => {
  await page.goto("/forest-edge.html");
  await expect(page.getByRole("region", { name: "Expedition map" })).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  await page.evaluate(() => {
    const key = "emberwood:forest-edge:v1";
    const state = JSON.parse(localStorage.getItem(key)!);
    state.day = 14;
    state.wood = 8;
    localStorage.setItem(key, JSON.stringify(state));
  });
  await page.reload();
  await page.locator("summary").filter({ hasText: "Expedition legacy" }).click();
  await expect(page.getByText(/Choose a landmark from Day 15/)).toBeVisible();
  await page.getByRole("button", { name: "Cabin", exact: true }).click();
  const inherit = page.getByRole("button", { name: "Leave a landmark and start the next expedition" });
  for (const day of [15, 16, 17]) {
    await page.getByRole("button", { name: "Wait at the cabin until dusk" }).click();
    await page.getByRole("button", { name: /Sleep until dawn/ }).click();
    await expect(page.getByText(new RegExp(`Day ${day} · 07:00`))).toBeVisible();
    if (day === 15) {
      await expect(page.getByText(/No landmark is ready to pass on/)).toBeVisible();
      await expect(inherit).toHaveCount(0);
    }
  }
  await page.locator("summary").filter({ hasText: "River landmarks" }).click();
  await page.getByRole("button", { name: "North gravel shoal", exact: true }).click();
  await page.getByRole("button", { name: "Follow the exposed stones", exact: true }).click();
  await page.getByRole("button", { name: /Weave a reed nursery/ }).click();
  await inherit.click();
  await expect(page.getByRole("option", { name: "North gravel shoal reed nursery" })).toHaveCount(1);
  await page.getByRole("button", { name: "Keep current expedition" }).click();
  await expect(page.locator(".forest-clock").getByText(/^Day 17 ·/)).toBeVisible();
});
