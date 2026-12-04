import { expect, test } from "./browser-fixture";

test("the quickbar toggles and persists Agni's Diya", async ({ page }) => {
  const title = page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await title.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  await page.goto("/");
  const slot = "emberwood-survival-1:g6-52";
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.survival.stock["gongju-0009"] = 1;
    save.survival.stock["cailiao-0049"] = 1;
    save.survival.quickbar[1] = "gongju-0009";
    localStorage.setItem(key, JSON.stringify(save));
  }, slot);
  await title.click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.keyboard.press("2");
  await page.locator("#game").click({ button: "right" });
  await expect(page.locator("#message")).toContainText("Agni's Diya is lit.");
  await page.goto("/");
  await title.click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).survival, slot);
  expect(saved.stock["cailiao-0049"]).toBe(0);
  expect(saved.myth.equipment.agni_diya.lit).toBe(true);
  expect(saved.myth.equipment.agni_diya.fuelSec).toBeGreaterThan(0);

  await page.evaluate((slot) => {
    const setItem = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === slot) throw new DOMException("Storage full", "QuotaExceededError");
      setItem.call(this, key, value);
    };
  }, slot);
  await page.keyboard.press("2");
  await page.locator("#game").click({ button: "right" });
  await expect(page.locator("#message")).toContainText("Agni's Diya is out.");
  await expect(page.locator("#message")).toContainText("then save again before leaving");
  expect(await page.evaluate((key) =>
    JSON.parse(localStorage.getItem(key)!).survival.myth.equipment.agni_diya.lit,
  slot)).toBe(true);
});
