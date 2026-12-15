import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("When a craftable recipe disappears, keyboard focus returns to the filter", async ({
  page,
}) => {
  await restore(page, {
    hero: { x: 264, y: 408 },
    inventory: { berry: 4, wood: 2, ration: 0, fiber: 0, stone: 0 },
  });
  await button(page, "Campfire: Craft").click();
  const panel = page.getByRole("region", { name: "Campfire crafting" });
  const ready = panel.getByLabel("Craftable now");
  await ready.check();
  const cakes = panel.getByRole("listitem").filter({
    has: page.getByRole("heading", { name: "Bake Berry Cakes" }),
  });
  const craft = cakes.getByRole("button", { name: "Craft", exact: true });
  await craft.focus();
  await page.keyboard.press("Enter");
  await expect(cakes.locator('li[data-lookup-item="berry"]')).toContainText(
    "2/2",
  );
  await expect(craft).toBeFocused();

  await page.keyboard.press("Enter");
  await expect(cakes).toHaveCount(0);
  await expect(ready).toBeFocused();
  await expect(ready).toBeChecked();
  await page.keyboard.press("Tab");
  await expect(panel.getByLabel("New recipes only")).toBeFocused();
  await panel.getByRole("button", { name: "Close" }).click();
  await expect(
    page.getByRole("button", { name: /Baked Berry Cake, quantity 2/ }),
  ).toBeVisible();
});
