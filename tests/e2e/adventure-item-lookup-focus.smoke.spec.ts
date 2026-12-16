import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Adventure lookup follows keyboard focus before a parked pointer", async ({
  page,
}) => {
  await restore(page, { inventory: { berry: 3, ration: 2 } });
  const hotbar = page.locator("[data-hud-hotbar]");
  const berries = hotbar.locator('[data-lookup-item="berry"]');
  const ration = hotbar.locator('[data-lookup-item="ration"]');
  const lookup = page.getByRole("dialog", { name: "Item lookup" });
  const title = lookup.getByRole("heading");
  await berries.focus();
  await page.keyboard.press("Tab");
  await expect(ration).toBeFocused();
  await berries.hover();
  await expect(ration).toBeFocused();

  await page.keyboard.press("r");
  await expect(title).toHaveText("Baked Berry Cake", { timeout: 3000 });
  await expect(lookup).toHaveAccessibleDescription("Baked Berry Cake");
  await expect(
    lookup.getByRole("button", { name: /^How to obtain/ }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("u");
  await expect(title).toHaveText("Baked Berry Cake");
  await expect(lookup.getByRole("button", { name: /^Uses/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.keyboard.press("Escape");
  await expect(ration).toBeFocused();

  await button(page, "Pause").focus();
  await page.keyboard.press("r");
  await expect(title).toHaveText("Red Berries");
  await expect(lookup).toHaveAccessibleDescription("Red Berries");
  await page.keyboard.press("Escape");
  await expect(button(page, "Pause")).toBeFocused();
  await expect(berries).toHaveAccessibleName(/quantity 3/);
  await expect(ration).toHaveAccessibleName(/quantity 2/);
});

test("Survival lookup describes the current ingredient when following a source and going back", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await expect(page.locator("#openPack")).toBeVisible();
  await page.keyboard.press("i");
  const pack = page.locator("#packDialog");
  await expect(pack).toBeVisible();
  await pack.locator('.stock-label[data-lookup-item="seed"]').hover();
  await page.keyboard.press("r");
  const lookup = page.getByRole("dialog", { name: "Item lookup" });
  await expect(lookup).toHaveAccessibleDescription("Seeds");
  await lookup
    .locator("li")
    .filter({ hasText: "Crafting · Seeds" })
    .getByRole("button", { name: "Wheat ×1", exact: true })
    .click();
  await expect(lookup).toHaveAccessibleDescription("Wheat");
  await lookup.getByRole("button", { name: "Back", exact: true }).click();
  await expect(lookup).toHaveAccessibleDescription("Seeds");
  await page.keyboard.press("Escape");
  await expect(lookup).toBeHidden();
  await expect(pack).toBeVisible();
});
