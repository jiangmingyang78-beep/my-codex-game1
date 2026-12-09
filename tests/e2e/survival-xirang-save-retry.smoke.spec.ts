import { expect, test } from "./browser-fixture";

const path = "/survival.html?renderer=canvas";
const silt = "cailiao-0044";
const plot = "804";
const receipt = "Xirang Silt has stabilized the ground.";
const warning =
  "This change is only in the current tab. Check browser storage permissions or free up space, then save again before leaving.";

for (const blocked of [false, true]) {
  test(`Xirang treatment ${blocked ? "warns of blocked storage without another spend" : "persists with the plain success receipt"}`, async ({
    page,
  }) => {
    await page.goto(path);
    await page.locator("#openWorld").click();
    await page.locator("#seedInput").fill("52");
    await page.locator("#createWorld").click();
    await expect(page.locator("#worldSeed")).toContainText("52");
    await page.locator("#saveFarm").click();
    await page.goto("/env.json");
    const key = await page.evaluate(
      ({ silt, plot }) => {
        const key = Object.keys(localStorage).find((entry) =>
          /^emberwood-survival-1:g\d+-52$/.test(entry),
        );
        if (!key) throw new Error("Missing disposable Survival world");
        const save = JSON.parse(localStorage.getItem(key) ?? "null");
        save.survival.stock[silt] = 2;
        save.survival.quickbar[1] = silt;
        save.survival.plots[plot] = { crop: "zuowu-0001", growth: 0, water: 0 };
        localStorage.setItem(key, JSON.stringify(save));
        return key;
      },
      { silt, plot },
    );
    await page.goto(path);
    await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
    const raw = () => page.evaluate((key) => localStorage.getItem(key), key);
    const saved = async () => JSON.parse((await raw()) ?? "null").survival;
    await page.evaluate(
      ({ key, blocked }) => {
        const setItem = Storage.prototype.setItem;
        Reflect.set(window, "blockXirangSave", blocked);
        Storage.prototype.setItem = function (item, value) {
          if (
            this === localStorage &&
            item === key &&
            Reflect.get(window, "blockXirangSave")
          ) {
            throw new DOMException("Fixture quota limit", "QuotaExceededError");
          }
          setItem.call(this, item, value);
        };
      },
      { key, blocked },
    );
    const before = await raw();
    const box = await page.locator("#game").boundingBox();
    if (!box) throw new Error("Missing Survival canvas");
    const apply = () =>
      page.mouse.click(
        box.x + (176 * box.width) / 384,
        box.y + (112 * box.height) / 224,
      );
    const message = page.locator("#message");
    await page.keyboard.press("2");
    await apply();
    await expect(message).toHaveText(
      blocked ? `${receipt} ${warning}` : receipt,
    );
    const slot = page.locator('#quickSlots [data-quick-slot="1"] .slot-count');
    await expect(slot).toHaveText("1");

    if (blocked) {
      expect(await raw()).toBe(before);
      await apply();
      await expect(message).not.toContainText(receipt);
      await expect(slot).toHaveText("1");
      expect(await raw()).toBe(before);
      await page.evaluate(() => Reflect.set(window, "blockXirangSave", false));
      await page.locator("#saveFarm").click();
      await expect(message).toHaveText("Survival progress saved.");
    }
    expect((await saved()).stock[silt]).toBe(1);
    expect((await saved()).myth.xirangTiles).toEqual({ "4,16": true });

    await page.reload();
    await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
    await page.keyboard.press("2");
    await apply();
    await expect(message).not.toContainText(receipt);
    await expect(slot).toHaveText("1");
    expect((await saved()).stock[silt]).toBe(1);
    expect((await saved()).myth.xirangTiles).toEqual({ "4,16": true });
  });
}
