import { adventure, button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Eternal HUD explains preparation, elapsed survival, and the next boss", async ({
  page,
}) => {
  await page.goto("/");
  await adventure(page).click();
  await page.locator('[data-ocid="title.eternal_button"]').click();
  const clock = page.locator("[data-hud-clock]");
  const start = button(page, "Start fighting");
  await expect(start).toBeVisible();
  await expect(clock).toContainText("Preparing");
  await expect(
    page.getByText(/^Choose your gear before combat/),
  ).toBeVisible();

  await start.click();
  await expect(clock).toContainText(/Survived 00:\d{2}/);
  await expect(clock).toContainText("Defeated 0");
  await expect(clock).toContainText(/Threat 1: enemy HP/);
  await expect(page.getByText(/^Next boss wave in \d{2}:\d{2}$/)).toBeVisible();
});
