import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";
const sandals = "xuezi-0004";
const ingredients = { "cailiao-0044": 1, "cailiao-0025": 4, "cailiao-0026": 1 };

test("The Yubu Sandals recipe explains their passive effects before crafting", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate(
    ({ key, ingredients, sandals }) => {
      const raw = localStorage.getItem(key);
      if (!raw) throw new Error("Missing disposable Survival save");
      const save = JSON.parse(raw);
      Object.assign(save.survival.stock, ingredients, { [sandals]: 0 });
      localStorage.setItem(key, JSON.stringify(save));
    },
    { key: slot, ingredients, sandals },
  );
  await page.goto("/survival.html");
  await page.locator("#openPack").click();
  const recipe = page.locator('[data-recipe="yubu_sandals"]');
  await expect(recipe).toContainText("Yubu Sandals");
  await expect(recipe).toContainText(
    "While carried: +30% base drying rate. Reduces slowdown on mud.",
  );
  const craft = recipe.locator('[data-craft="yubu_sandals"]');
  await expect(craft).toBeEnabled();
  await craft.click();
  await expect(page.locator("#packStatus")).toContainText(
    "Crafted 1 Yubu Sandals.",
  );
  const readStock = () =>
    page.evaluate((key) => {
      const raw = localStorage.getItem(key);
      if (!raw) throw new Error("Missing Survival save");
      return JSON.parse(raw).survival.stock;
    }, slot);
  const stock = await readStock();
  expect(stock[sandals]).toBe(1);
  for (const key of Object.keys(ingredients)) expect(stock[key] ?? 0).toBe(0);
  await page.reload();
  expect((await readStock())[sandals]).toBe(1);
});
