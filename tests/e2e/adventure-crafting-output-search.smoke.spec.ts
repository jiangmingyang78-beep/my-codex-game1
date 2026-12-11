import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Adventure recipe search finds the name on the crafted item", async ({
  page,
}) => {
  await restore(page, {
    camp: 2,
    hero: { x: 264, y: 408 },
    inventory: { berry: 2, wood: 1, ration: 0 },
  });
  const camp = page.getByRole("button", {
    name: /^Campfire: craft(?: and upgrade)?$/i,
  });
  await camp.first().click();
  const panel = page.getByRole("dialog", { name: "Campfire crafting" });
  const search = panel.getByRole("searchbox");
  const filters = panel.getByRole("group", { name: "Recipe filters" });
  await panel.getByRole("button", { name: "Supplies", exact: true }).click();
  await filters.getByLabel("Craftable now").check();
  await search.fill("  BaKed BeRRy CAke ");
  await expect(
    panel.getByRole("heading", { name: "Bake Berry Cakes" }),
  ).toBeVisible();
  await expect(panel.getByRole("status")).toHaveText("1 recipe");
  await search.fill("  CAKE   WOOD   baked  ");
  await expect(panel.getByRole("heading", { name: "Bake Berry Cakes" })).toBeVisible();
  await expect(panel.getByRole("status")).toHaveText("1 recipe");
  await search.fill("cake stone baked");
  await expect(panel.getByRole("heading", { name: "Bake Berry Cakes" })).toHaveCount(0);
  await search.fill("cake wood baked");
  await panel.getByRole("button", { name: "Craft", exact: true }).click();
  await expect(
    panel.getByRole("heading", { name: "Bake Berry Cakes" }),
  ).toHaveCount(0);
  await filters.getByLabel("Craftable now").uncheck();
  await expect(
    panel.getByRole("heading", { name: "Bake Berry Cakes" }),
  ).toBeVisible();

  await panel
    .getByRole("button", { name: "Camp and materials", exact: true })
    .click();
  await search.fill("Iron Ingot");
  const remelt = panel.getByRole("heading", {
    name: "Locked · Remelt Iron Scrap",
    exact: true,
  });
  await expect(remelt).toHaveCount(0);
  await filters.getByLabel("Show locked recipes").check();
  await expect(remelt).toBeVisible();
  const card = panel.getByRole("listitem").filter({ has: remelt });
  await expect(
    card.getByRole("button", { name: "Craft", exact: true }),
  ).toHaveCount(0);
  await panel.getByRole("button", { name: "Close", exact: true }).click();
  await expect(
    page.getByRole("button", { name: /Baked Berry Cake, quantity 1$/ }),
  ).toBeVisible();
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const inventory = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("emberwood-torch:run:v1") ?? "null").state
        .inventory,
  );
  expect(inventory).toMatchObject({ ration: 1 });
  expect(inventory.berry ?? 0).toBe(0);
  expect(inventory.wood ?? 0).toBe(0);
});
