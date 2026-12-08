import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("The craftable filter explains when the last available recipe is spent", async ({
  page,
}) => {
  await restore(page, {
    hero: { x: 264, y: 408 },
    inventory: { berry: 2, wood: 1, ration: 0, fiber: 0, stone: 0 },
  });
  await button(page, "Campfire: Craft").click();
  const panel = page.getByRole("region", { name: "Campfire crafting" });
  const ready = panel.getByLabel("Craftable now");
  const status = panel.getByRole("status");
  await ready.check();
  const cakes = panel.getByRole("listitem").filter({
    has: page.getByRole("heading", { name: "Bake Berry Cakes" }),
  });
  await cakes.getByRole("button", { name: "Craft", exact: true }).click();
  await expect(status).toHaveText(
    "Nothing is craftable now. Reset filters to see what's missing.",
  );
  await expect(ready).toBeChecked();
  await panel.getByRole("button", { name: "Reset filters" }).click();
  await expect(ready).not.toBeChecked();
  await expect(cakes).toBeVisible();
  await expect(
    cakes.getByRole("button", { name: "Craft", exact: true }),
  ).toBeDisabled();
  await panel.getByRole("button", { name: "Close" }).click();
  await expect(
    page.getByRole("button", { name: /Baked Berry Cake, quantity 1/ }),
  ).toBeVisible();
});
