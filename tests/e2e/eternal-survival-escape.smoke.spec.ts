import { adventure, button } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Escape cancels the Eternal leave confirmation before resuming play", async ({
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
  const pause = page.getByRole("dialog", { name: "Paused" });
  await go.click();
  await expect(keep).toBeFocused();
  await expect(keep).toHaveAttribute("aria-keyshortcuts", "Escape");
  await leave.focus();
  await expect(leave).toBeFocused();
  await page.keyboard.down("Escape");
  await expect(leave).toHaveCount(0);
  await page.keyboard.down("Escape");
  await page.keyboard.up("Escape");
  await expect(pause).toBeVisible();
  await expect(go).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(pause).toBeHidden();
  await expect(page).not.toHaveURL(/survival\.html/);
  await expect(page.locator("[data-hud-clock]")).toContainText("Survived");
});

test("Escape from Controls still cancels the Eternal leave prompt first", async ({
  page,
}) => {
  await page.goto("/");
  await adventure(page).click();
  await page.locator('[data-ocid="title.eternal_button"]').click();
  await button(page, "Start fighting").click();
  await button(page, "Pause").click();
  const pause = page.getByRole("dialog", { name: "Paused" });
  const go = button(page, "Go to Survival Mode");
  const keep = button(page, "Keep this run");
  const leave = button(page, "Leave for Survival");
  await go.click();
  await expect(keep).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(leave).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    pause.locator("summary").filter({ hasText: /^Controls$/ }),
  ).toBeFocused();
  await page.keyboard.down("Escape");
  await expect(pause).toBeVisible({ timeout: 2000 });
  await expect(go).toBeFocused({ timeout: 2000 });
  await expect(leave).toBeHidden();
  await page.keyboard.down("Escape");
  await page.keyboard.up("Escape");
  await expect(pause).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(pause).toBeHidden();
  await expect(page).not.toHaveURL(/survival\.html/);
});
