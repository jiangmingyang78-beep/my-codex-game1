import { expect, test } from "./browser-fixture";

test("a fresh seeded world saves and restores its mythology container", async ({ page }) => {
  const title = page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await title.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  const key = await page.evaluate(() =>
    Object.keys(localStorage).find((entry) => /^emberwood-survival-1:g\d+-52$/.test(entry)),
  );
  expect(key).toBeDefined();
  const myth = { version: 1, treesByTile: { "2,3": { lastHarvestDay: 1 } } };
  await page.goto("/");
  const originalGrid = await page.evaluate(({ key, myth }) => {
    const checkpoint = JSON.parse(localStorage.getItem(key!)!);
    if (JSON.stringify(checkpoint.survival.myth) !== '{"version":1}')
      throw new Error("The new save does not contain the expected myth default.");
    checkpoint.survival.myth = myth;
    localStorage.setItem(key!, JSON.stringify(checkpoint));
    return checkpoint.worldGrid;
  }, { key, myth });
  await title.click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key!)!), key);
  expect(saved.survival.myth).toEqual(myth);
  expect(saved.worldGrid.schemaVersion).toBe(originalGrid.schemaVersion);
});
