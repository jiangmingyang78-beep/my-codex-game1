import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Escape closes pointer-only equipment tips before pausing Adventure", async ({
  page,
}) => {
  await restore(page, { inventory: { iron_boots: 1 } });
  const boots = button(page, "Iron Snow Boots");
  const tip = page.getByRole("tooltip").filter({ hasText: "Iron Snow Boots" });
  const pause = button(page, "Pause");
  const paused = page.getByRole("dialog", { name: "Paused" });

  await pause.focus();
  await boots.hover();
  await expect(tip).toBeVisible();
  await expect(pause).toBeFocused();
  await page.keyboard.press("Escape");
  // Check this before checking visibility: pausing also obscures the tip.
  await expect(pause).toBeFocused({ timeout: 2500 });
  await expect(paused).toHaveCount(0);
  await expect(tip).toBeHidden();

  await page.mouse.move(1, 1);
  await boots.hover();
  await expect(tip).toBeVisible();
  await page.mouse.move(1, 1);
  await expect(tip).toBeHidden();
  await pause.evaluate((node) => node.blur());
  await boots.hover();
  await expect(boots).not.toBeFocused();
  await page.keyboard.down("Escape");
  try {
    await expect(tip).toBeHidden();
    await expect(paused).toHaveCount(0);
    await page.mouse.move(1, 1);
    await page.keyboard.down("Escape");
    // Give Phaser time to consume a keyboard event that reaches its queue.
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }),
    );
    await expect(paused).toHaveCount(0);
  } finally {
    await page.keyboard.up("Escape");
  }
  await page.keyboard.down("Escape");
  try {
    await expect(paused).toBeVisible();
  } finally {
    await page.keyboard.up("Escape");
  }
});
