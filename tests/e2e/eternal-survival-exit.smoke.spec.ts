import { adventure, button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Eternal asks before discarding the run to enter Survival", async ({
  page,
}) => {
  await page.goto("/");
  await adventure(page).click();
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await button(page, "Pause").click();

  const go = button(page, "Go to Survival Mode");
  const keep = button(page, "Keep this run");
  const leave = button(page, "Leave for Survival");
  await go.click();
  await expect(keep).toBeFocused();
  await expect(keep).toHaveAccessibleDescription(
    /This Eternal run will end without saving/,
  );
  await page.keyboard.press("Enter");
  await expect(go).toBeFocused();
  await expect(leave).toHaveCount(0);
  await expect(page).not.toHaveURL(/survival\.html/);

  await button(page, "Resume").click();
  await expect(page.locator("[data-hud-clock]")).toContainText("Survived");
  await button(page, "Pause").click();
  await go.click();
  await expect(leave).toBeVisible();
  await leave.click();
  await expect(page).toHaveURL(/survival\.html/);
  await expect(page.locator("#game")).toBeVisible();
});
