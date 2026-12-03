import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";

test("a generation-six checkpoint without myth keeps camp and omen records and gains bundle seedlings", async ({ page }) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  const hero = await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    Reflect.deleteProperty(save.survival, "myth");
    save.survival.bundleProgress = { completed: ["forest-goods", "field-kit"] };
    save.survival.omens.records = { "LeyLine.1": [{ day: 1, x: 5, y: 16 }] };
    save.survival.omens.facilities.LeyLine = { x: 4, y: 16, level: 1 };
    Object.assign(save.survival.stock, {
      "cailiao-0001": 37, "cailiao-0002": 10, "cailiao-0003": 6, "cailiao-0044": 1,
    });
    localStorage.setItem(key, JSON.stringify(save));
    return save.hero;
  }, slot);

  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.getByRole("button", { name: "Field book" }).click();
  await expect(page.locator("#omenBody")).toContainText("Dragon Seismoscope · tier 1");
  await page.getByRole("button", { name: "Observation book" }).click();
  await expect(page.locator("#omenBody")).toContainText("Still Waters ×1");
  await page.locator("#omenClose").click();
  await page.locator("#openTech").click();
  await page.locator("#bundleBoardSummary").click();
  const bundle = page.locator(".bundle-card").filter({ hasText: "Emberland Relics" });
  await bundle.getByRole("button", { name: "Donate available" }).click();
  await expect(bundle).toContainText("Complete");
  await page.locator("#closeTech").click();
  await page.reload();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.locator("#saveFarm").click();
  const restored = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), slot);
  expect(restored.hero).toMatchObject({ x: hero.x, y: hero.y });
  expect(restored.survival.generationVersion).toBe(6);
  expect(restored.survival.myth.version).toBe(1);
  expect(restored.survival.omens.records["LeyLine.1"]).toHaveLength(1);
  expect(restored.survival.stock["cailiao-0001"]).toBe(37);
  expect(restored.survival.stock["cailiao-0058"]).toBe(1);
  expect(restored.survival.stock["cailiao-0059"]).toBe(1);
});
