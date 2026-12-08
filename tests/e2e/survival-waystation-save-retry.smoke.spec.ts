import { expect, test } from "./browser-fixture";

const site = "buried_waystation@0,-2";
const slot = "emberwood-survival-1:g6-42";
const resin = "cailiao-0026";

test("A failed Buried Waystation save keeps the finds recoverable without replay", async ({
  page,
}) => {
  const start = page.locator('[data-ocid="title.survival_button"]');
  const destination = page.locator(`#landmarkTarget option[value="${site}"]`);
  const message = page.locator("#message");
  const raw = () => page.evaluate((key) => localStorage.getItem(key), slot);
  const saved = async () => JSON.parse((await raw()) ?? "null").survival;

  await page.goto("/");
  await start.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("42");
  await page.locator("#saveFarm").click();
  await page.goto("/");
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key) ?? "null");
    save.hero.x = 26 * 16 + 8;
    save.hero.y = -52 * 16 + 8;
    save.survival.stock["gongju-0007"] = 1;
    localStorage.setItem(key, JSON.stringify(save));
  }, slot);
  await start.click();
  await expect(destination).toHaveText("Buried Waystation · 26, -52");
  await page.locator("#saveFarm").click();
  const before = await raw();
  const initialResin = (await saved()).stock[resin] ?? 0;

  await page.evaluate((key) => {
    const native = Storage.prototype.setItem;
    Reflect.set(window, "blockWaystationSave", true);
    Storage.prototype.setItem = function (item, value) {
      if (
        this === localStorage &&
        item === key &&
        Reflect.get(window, "blockWaystationSave")
      ) {
        throw new DOMException(
          "Disposable quota failure",
          "QuotaExceededError",
        );
      }
      native.call(this, item, value);
    };
  }, slot);

  await page.keyboard.press("e");
  await expect(message).toContainText("The trail tally is still legible.");
  await expect(message).toContainText("save again before leaving");
  expect(await raw()).toBe(before);
  await page.keyboard.press("e");
  await expect(message).toHaveText("Already explored: Buried Waystation.");
  expect(await raw()).toBe(before);

  await page.evaluate(() => Reflect.set(window, "blockWaystationSave", false));
  await page.locator("#saveFarm").click();
  await expect(message).toHaveText("Survival progress saved.");
  await expect
    .poll(async () => (await saved()).stock[resin] ?? 0)
    .toBe(initialResin + 2);

  await page.goto("/");
  await start.click();
  await expect(destination).toHaveText("Buried Waystation · 26, -52");
  await page.keyboard.press("e");
  await expect(message).toHaveText("Already explored: Buried Waystation.");
  const after = await saved();
  expect(after.encounterProgress.spent).toContain(site);
  expect(after.stock[resin]).toBe(initialResin + 2);
  expect(after.stock["gongju-0007"]).toBe(1);
});
