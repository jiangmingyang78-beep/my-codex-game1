import { restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test.use({ hasTouch: true, viewport: { width: 430, height: 850 } });

test("Craft output controls name their target and open the matching lookup", async ({
  page,
}) => {
  await restore(page, {
    hero: { x: 264, y: 408 },
    inventory: { berry: 3, wood: 2 },
  });
  await page
    .getByRole("button", { name: /^Campfire: craft(?: and upgrade)?$/i })
    .first()
    .tap();
  const panel = page.getByRole("region", { name: "Campfire crafting" });
  const cake = panel.getByRole("button", {
    name: "Item details: Baked Berry Cake",
    exact: true,
  });
  const bandage = panel.getByRole("button", {
    name: "Item details: Bandage",
    exact: true,
  });
  const detail = page.getByRole("dialog", { name: "Item lookup" });
  for (const [control, title] of [[cake, "Baked Berry Cake"], [bandage, "Bandage"]] as const) {
    await control.tap();
    await expect(detail.locator("h2")).toHaveText(title);
    await detail.getByRole("button", { name: "Close item lookup" }).tap();
    await expect(control).toBeFocused();
    await expect(panel).toBeVisible();
  }
  const cakeRecipe = panel.locator("ul > li").filter({
    has: page.getByRole("heading", { name: "Bake Berry Cakes", exact: true }),
  });
  await expect(cakeRecipe.locator('li[data-lookup-item="berry"]')).toContainText("3/2");
});
