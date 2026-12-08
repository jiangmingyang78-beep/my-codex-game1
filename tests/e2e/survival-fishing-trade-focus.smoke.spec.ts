import { expect, test } from "./browser-fixture";

test("Survival keeps keyboard focus on remaining fishing trades", async ({
  page,
}) => {
  const title = page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await title.click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await page.locator("#saveFarm").click();
  await page.goto("/");

  const key = await page.evaluate(() => {
    const slot = Object.keys(localStorage).find(
      (id) => id.startsWith("emberwood-survival-1") && id.endsWith("-52"),
    );
    const raw = slot && localStorage.getItem(slot);
    if (!slot || !raw) throw new Error("Missing temporary Survival save");
    const file = JSON.parse(raw);
    Object.assign(file.hero, { x: 88, y: 264 });
    Object.assign(file.survival.stock, {
      "cailiao-0039": 2,
      "cailiao-0040": 1,
    });
    localStorage.setItem(slot, JSON.stringify(file));
    return slot;
  });
  const read = () =>
    page.evaluate((slot) => {
      const raw = localStorage.getItem(slot);
      if (!raw) throw new Error("Missing temporary Survival save");
      return JSON.parse(raw).survival.stock;
    }, key);
  const before = await read();
  await title.click();
  await page.locator("#openPack").click();

  const bell = page.locator('[data-exchange="oldCopperBell"]');
  const watch = page.locator('[data-exchange="oldPocketWatch"]');
  await bell.focus();
  await page.keyboard.press("Enter");
  await expect(bell).toBeFocused();
  expect((await read())["cailiao-0039"]).toBe(1);

  await page.keyboard.press("Enter");
  await expect(bell).toHaveCount(0);
  await expect(watch).toBeFocused();
  expect((await read())["cailiao-0040"]).toBe(1);
  await page.keyboard.press("Enter");
  await expect(watch).toHaveCount(0);
  await expect(page.locator("#closePack")).toBeFocused();

  const after = await read();
  expect(after["cailiao-0039"]).toBe(0);
  expect(after["cailiao-0040"]).toBe(0);
  expect(after["cailiao-0009"]).toBe((before["cailiao-0009"] ?? 0) + 5);
  expect(after["cailiao-0008"]).toBe((before["cailiao-0008"] ?? 0) + 1);
  await page.reload();
  await page.locator("#openPack").click();
  await expect(page.locator("#packStock [data-exchange]")).toHaveCount(0);
  expect(await read()).toEqual(after);
});
