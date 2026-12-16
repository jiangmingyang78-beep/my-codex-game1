import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Escape dismisses a focused equipment tip without moving focus or pausing", async ({
  page,
}) => {
  await restore(page, { inventory: { iron_boots: 1 } });
  const boots = button(page, "Iron Snow Boots");
  const tip = page.getByRole("tooltip").filter({ hasText: "Iron Snow Boots" });
  await boots.focus();
  await expect(tip).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(boots).toBeFocused();
  await expect(tip).toBeHidden();
  await expect(page.getByRole("dialog", { name: "Paused" })).toHaveCount(0);

  await boots.click();
  await expect(tip).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(tip).toBeHidden();
  await button(page, "Pause").click();
  await expect(page.getByRole("dialog", { name: "Paused" })).toBeVisible();
  await button(page, "Resume").click();
  await button(page, "Pause").focus();
  await boots.focus();
  await expect(tip).toBeVisible();
});
