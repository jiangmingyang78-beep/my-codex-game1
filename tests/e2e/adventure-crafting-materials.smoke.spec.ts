import { restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Adventure recipes keep live ingredient counts after crafting", async ({ page }) => {
  await restore(page, {
    hero: { x: 264, y: 408 },
    inventory: { berry: 3, wood: 2 },
  });
  await page.getByRole("button", { name: /^Campfire: craft(?: and upgrade)?$/i }).first().click();
  const panel = page.getByRole("region", { name: "Campfire crafting" });
  await panel.getByRole("searchbox").fill("Bake Berry Cakes");
  const craft = panel.getByRole("button", { name: "Craft", exact: true });
  const berry = panel.locator('li[data-lookup-item="berry"]');
  const wood = panel.locator('li[data-lookup-item="wood"]');
  await expect(berry).toContainText("3/2");
  await expect(wood).toContainText("2/1");
  await craft.click();

  await expect(craft).toBeDisabled();
  await expect(berry).toContainText("1/2", { timeout: 2500 });
  await expect(berry.getByLabel("1 missing")).toBeVisible();
  await expect(wood).toContainText("1/1");
  await expect(wood.getByLabel(/missing/)).toHaveCount(0);
});
