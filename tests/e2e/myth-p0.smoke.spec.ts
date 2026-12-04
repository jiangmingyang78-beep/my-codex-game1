import { expect, test } from "./browser-fixture";

test("a Taiping Vat can be built, filled with the canteen, and reloaded", async ({ page }) => {
  const title = page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await title.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  await page.goto("/");
  const { key, hero } = await page.evaluate(() => {
    const key = Object.keys(localStorage).find((id) => /^emberwood-survival-1:g\d+-52$/.test(id))!;
    const save = JSON.parse(localStorage.getItem(key)!);
    Object.assign(save.survival.stock, { "cailiao-0002": 8, "cailiao-0010": 3, "cailiao-0005": 3 });
    localStorage.setItem(key, JSON.stringify(save));
    return { key, hero: save.hero };
  });
  await title.click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.keyboard.press("5");
  await page.locator("#blueprintBtn").click();
  await page.locator('#blueprintList [data-plan="taiping_vat"]').click();
  const box = (await page.locator("#game").boundingBox())!;
  const target = {
    x: box.x + (192 + 6.5 * 16 - hero.x) * box.width / 384,
    y: box.y + (112 + 17.5 * 16 - hero.y) * box.height / 224,
  };
  await page.mouse.click(target.x, target.y, { button: "right" });
  await expect(page.locator("#message")).toHaveText("Built Taiping Fire Vat.");
  await page.keyboard.press("3");
  await page.mouse.click(target.x, target.y, { button: "right" });
  await expect(page.locator("#message")).toContainText("Taiping Vat refilled. Water: 3.");
  await page.goto("/");
  await title.click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).survival, key);
  expect(saved.myth.facilitiesByTile["6,17"]).toEqual({ id: "taiping_vat", water: 3 });
});
