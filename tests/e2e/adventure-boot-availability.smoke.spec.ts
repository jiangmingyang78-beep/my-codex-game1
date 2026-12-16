import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test.use({ hasTouch: true, viewport: { width: 750, height: 540 } });

test("The footwear HUD follows actual dash availability without changing its action", async ({ page }) => {
  await restore(page, {
    hero: { hunger: 2 },
    inventory: { iron_boots: 1, iron_buckler: 1, berry: 1 },
  });
  const boots = button(page, "Iron Snow Boots");
  const buckler = button(page, "Wrought-Iron Buckler");
  const dash = button(page, "Dash");
  const gear = page.getByRole("list", { name: "Carried equipment" });
  await expect(gear).toBeVisible();
  await expect(boots).toHaveAccessibleDescription(/Low fullness: dash unavailable/);
  await boots.tap();
  const tip = page.getByRole("tooltip").filter({ hasText: "Low fullness" });
  await expect(tip).toBeVisible();
  await expect(tip.getByText("Iron Snow Boots", { exact: true })).toBeVisible();
  await expect(boots).not.toHaveAccessibleDescription(/Iron Snow Boots/);
  await expect(buckler).not.toHaveAccessibleDescription(/Wrought-Iron Buckler/);
  await button(page, "Move left").tap({ trial: true });
  await expect(buckler).toHaveAccessibleDescription(/Ready/);
  await expect(dash).toHaveAccessibleDescription("Low fullness");
  await dash.tap();
  await expect(dash).toHaveAccessibleDescription("Low fullness");
  await expect(boots).toHaveAccessibleDescription(/Low fullness: dash unavailable/);

  await button(page, "Quick slot 1: Red Berries, quantity 1").tap();
  await expect(button(page, "Quick slot 1: Red Berries, quantity 0")).toBeDisabled();
  await expect(dash).toHaveAccessibleDescription("Ready");
  await expect(boots).toHaveAccessibleDescription(/Ready/);
  await dash.tap();
  await expect(boots).toHaveAccessibleDescription(/Cool [0-9]+ s/);
  await expect(boots).toHaveAccessibleDescription(/Ready/, { timeout: 15_000 });
});
