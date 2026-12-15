import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("Locked Adventure recipes distinguish discovery routes from campfire level", async ({
  page,
}) => {
  await restore(page, { hero: { x: 264, y: 408 }, camp: 1 });
  await button(page, "Campfire: Craft").click();
  const panel = page.getByRole("dialog", { name: "Campfire crafting" });
  await panel.getByLabel("Show locked recipes").check();
  const card = (name: string) =>
    panel.getByRole("listitem").filter({
      has: page.getByRole("heading", {
        name: `Locked · ${name}`,
        exact: true,
      }),
    });
  const lantern = card("Make an Ember Lantern");
  await expect(
    lantern.getByText(
      "To unlock: pick up Iron Scrap or light the Relay Brazier at Old Mill.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    lantern.getByText("Minimum campfire level to craft: 3.", { exact: true }),
  ).toBeVisible();
  await expect(
    lantern.getByRole("button", { name: "Craft", exact: true }),
  ).toHaveCount(0);
  await expect(
    card("Build a Relay Brazier").getByText(
      "To unlock: complete “Upgrade Campfire to Level 2”.",
      { exact: true },
    ),
  ).toBeVisible();
  await expect(
    card("Remelt Iron Scrap").getByText("To unlock: pick up Iron Scrap.", {
      exact: true,
    }),
  ).toBeVisible();

  const search = panel.getByRole("searchbox");
  await search.fill("ember lantern");
  await expect(lantern).toBeVisible();
  await expect(card("Remelt Iron Scrap")).toHaveCount(0);
});
