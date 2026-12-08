import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

test("The Resin Torch recipe explains capped fuel and possible ignition before crafting", async ({
  page,
}) => {
  await restore(page, {
    hero: { x: 264, y: 408 },
    inventory: { resin: 2, wood: 3 },
  });
  await button(page, /^Campfire: craft(?: and upgrade)?$/i).click();
  const craft = page.getByRole("dialog", { name: "Campfire crafting" });
  await craft.getByRole("searchbox").fill("Resin Torch");
  const row = craft.getByRole("listitem").filter({
    has: page.getByRole("heading", { name: "Make a Resin Torch" }),
  });
  await expect(row).toContainText("Restores up to 45 Torch fuel.");
  await expect(row).toContainText(
    "It can ignite the tile ahead even when fuel is full.",
  );
  await row.getByRole("button", { name: "Craft", exact: true }).click();
  await craft.getByRole("button", { name: "Close" }).click();
  await expect(
    button(page, "Quick slot 7: Resin Torch, quantity 1"),
  ).toBeVisible();
});

test("A Resin Torch can be spent at full fuel after a capped refill", async ({
  page,
}) => {
  await restore(page, {
    elapsed: 30,
    weather: "clear",
    hero: { x: 472, y: 408, light: 90, facingX: 1, facingY: 0 },
    inventory: { resin_torch: 2 },
  });
  const fuel = page
    .locator("[data-hud-stat-label]")
    .filter({ hasText: /^Torch \d/ });
  await expect(fuel).toHaveText("Torch 90");
  await button(page, "Quick slot 7: Resin Torch, quantity 2").click();
  await expect(fuel).toHaveText("Torch 100");
  await button(page, "Quick slot 7: Resin Torch, quantity 1").click();
  await expect(fuel).toHaveText("Torch 100");
  await expect(button(page, /^Quick slot 7: Resin Torch/)).toHaveCount(0);
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  const result = await page.evaluate(() => {
    const saved = JSON.parse(
      localStorage.getItem("emberwood-torch:run:v1") ?? "null",
    );
    return {
      fuel: saved.state.hero.light,
      stock: saved.state.inventory.resin_torch ?? 0,
    };
  });
  expect(result).toEqual({ fuel: 100, stock: 0 });
});
