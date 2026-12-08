import type { Page } from "@playwright/test";
import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const preview =
  "Restores 35 Fullness and 2 base Health, up to your current limits.";

async function useMeatAndSave(page: Page) {
  const meat = button(page, /^Quick slot \d+: Grilled Meat, quantity 1$/);
  await expect(meat).toBeEnabled({ timeout: 15_000 });
  await meat.click();
  await expect(meat).toHaveCount(0);
  await button(page, "Pause").click();
  await button(page, "Save progress").click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  return page.evaluate(() => {
    const raw = localStorage.getItem("emberwood-torch:run:v1");
    if (raw === null) throw new Error("Missing disposable Adventure save");
    const save = JSON.parse(raw);
    return { hero: save.state.hero, inventory: save.state.inventory };
  });
}

test("Adventure shows both Grilled Meat benefits before crafting and eating", async ({
  page,
}) => {
  await restore(page, {
    elapsed: 10,
    weather: "clear",
    hero: { x: 264, y: 408, hp: 2, hunger: 34 },
    inventory: { raw_meat: 1, wood: 1 },
    recipes: ["cook_roast_meat"],
  });
  await page
    .getByRole("button", { name: /^Campfire: craft(?: and upgrade)?$/i })
    .first()
    .click({ timeout: 18_000 });
  const craft = page.getByRole("dialog", { name: "Campfire crafting" });
  await craft.getByRole("searchbox").fill("Grill Meat");
  await expect(craft.getByText(preview, { exact: true })).toBeVisible({
    timeout: 1400,
  });
  await craft.getByRole("button", { name: "Craft", exact: true }).click();
  await craft.getByRole("button", { name: "Close", exact: true }).click();
  const { hero, inventory } = await useMeatAndSave(page);
  expect(hero.hp).toBe(4);
  expect(hero.hunger).toBeGreaterThan(67);
  expect(hero.hunger).toBeLessThanOrEqual(69);
  for (const id of ["raw_meat", "wood", "roast_meat"])
    expect(inventory[id] ?? 0).toBe(0);
});

test("Existing Health and Fullness caps still apply to Grilled Meat", async ({
  page,
}) => {
  await restore(page, {
    elapsed: 10,
    weather: "clear",
    hero: { x: 440, y: 408, hp: 5, hunger: 98 },
    inventory: { roast_meat: 1 },
  });
  const { hero, inventory } = await useMeatAndSave(page);
  expect(hero.hp).toBe(6);
  expect(hero.hunger).toBeGreaterThan(99);
  expect(hero.hunger).toBeLessThanOrEqual(100);
  expect(inventory.roast_meat ?? 0).toBe(0);
});
