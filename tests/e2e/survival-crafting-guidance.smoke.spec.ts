import { type Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

async function freshSurvival(page: Page) {
  await page.goto("/");
  await page.locator('[data-ocid="title.survival_button"]').click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
}

const recipe = (page: Page, id: string) =>
  page.locator(`#recipeList button[data-craft="${id}"]`);

test("Pack names a missing ingredient and updates after spending the last wheat", async ({ page }) => {
  await freshSurvival(page);
  await page.locator("#saveFarm").click();
  await page.locator("#openPack").click();
  await expect(recipe(page, "bandage")).toHaveText("Need Wool ×1");
  await expect(recipe(page, "bandage")).toBeDisabled();

  const stock = () =>
    page.evaluate(() => {
      const key = Object.keys(localStorage).find(
        (candidate) =>
          candidate.includes("emberwood-survival-1") &&
          candidate.endsWith("-52"),
      );
      if (!key) throw new Error("Survival seed 52 save is missing");
      const saved = JSON.parse(localStorage.getItem(key) ?? "null")
        .survival.stock;
      return { wheat: saved["cailiao-0006"], seed: saved["cailiao-0004"] };
    });
  const initial = await stock();
  expect(initial.wheat).toBe(2);
  const seeds = recipe(page, "seed");
  for (let craft = 1; craft <= 2; craft++) {
    await expect(seeds).toBeEnabled();
    await seeds.click();
    await expect.poll(stock).toEqual({
      wheat: initial.wheat - craft,
      seed: initial.seed + 2 * craft,
    });
  }
  await expect(seeds).toHaveText("Need Wheat ×1");
  await expect(seeds).toBeDisabled();

  await page.locator("#closePack").click();
  await page.locator("#openPack").click();
  await expect(seeds).toHaveText("Need Wheat ×1");
});

test("Pack tells players which project must be built for a locked recipe", async ({ page }) => {
  await freshSurvival(page);
  await page.locator("#openPack").click();
  const charcoal = recipe(page, "charBlock");
  await expect(charcoal).toBeDisabled();
  await expect(charcoal).toHaveText(/^(Build .*[Kk]iln)$/);
});

test("Pack identifies the recipe that is being crafted", async ({ page }) => {
  await freshSurvival(page);
  await page.locator("#openPack").click();
  const seeds = recipe(page, "seed");
  await seeds.click();
  await expect(seeds).toHaveText("Crafting…", { timeout: 750 });
  await expect(page.locator("#packStatus")).toHaveText(/^Crafting .+…$/, { timeout: 750 });
  await expect(page.locator("#packStatus")).toContainText("Crafted");
  await expect(seeds).toHaveText("Craft");
});

test("Blueprint names only the materials missing for the selected plan", async ({ page }) => {
  await freshSurvival(page);
  const wood = page.locator("#quickSlots").getByRole("button", { name: /Wood/i });
  await wood.click();
  const picker = page.locator("#blueprintBtn");
  await picker.click();
  await page.locator('#blueprintList [data-plan="bed"]').click();
  const cost = page.locator("#buildCost");
  await expect(cost).toHaveText(/Wood ×4.*Wool ×2.*Need Wood ×1.*Wool ×2/);
  await picker.click();
  await page.locator('#blueprintList [data-plan="floor"]').click();
  await expect(cost).toHaveText("Wood ×1");
});
