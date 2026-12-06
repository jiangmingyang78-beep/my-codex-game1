import { button, restore } from "./adventure-save-fixture";
import { expect, test } from "./browser-fixture";

const advice = "Carry a Warm Stone near a lit campfire to charge it.";
test.use({ hasTouch: true, viewport: { width: 390, height: 780 } });

test("Adventure cold-wave advice names a lit campfire at touch width", async ({
  page,
}) => {
  test.setTimeout(85_000);
  await restore(page, {
    elapsed: 1351,
    weather: "clear",
    hero: { light: 100, hp: 6 },
  });
  const forecast = page
    .getByLabel("Survival condition")
    .locator(".pressure-forecast");
  await expect(forecast).toContainText("Cold wave", { timeout: 14_000 });
  await expect(forecast).toContainText(advice);
  const box = (await forecast.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  await expect(button(page, "Pause")).toBeVisible();
});

test("Survival cold-wave advice matches how a carried stone charges at the hearth", async ({
  page,
}) => {
  test.setTimeout(130_000);
  const title = page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await title.tap();
  await page.locator("#openWorld").tap();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").tap();
  await page.locator("#saveFarm").tap();
  const source = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(
      (k) => k.includes("emberwood-survival-1") && k.endsWith("-52"),
    )!;
    return { key, json: localStorage.getItem(key)! };
  });
  async function enter(fuel: number) {
    await page.goto("/");
    await page.evaluate(
      ({ key, json, fuel }) => {
        const file = JSON.parse(json);
        Object.assign(file.survival, {
          age: 3 * 192 + 1,
          fuel,
          winterDay: 4,
          cozyMode: false,
        });
        file.survival.stock["cailiao-0042"] = 1;
        file.survival.survivalCondition = {
          wetness: 45,
          temperature: 40,
          sanity: 70,
          tier: 0,
          warmCharge: 0,
          coldCharge: 0,
        };
        file.survival.builds = {};
        localStorage.setItem(key, JSON.stringify(file));
      },
      { ...source, fuel },
    );
    await title.tap();
    await expect(page.locator("#survivalForecast")).toContainText("Cold wave", {
      timeout: 16_000,
    });
    await expect(page.locator("#survivalForecast")).toContainText(advice);
  }
  const charge = page.locator("#thermalItems");
  await enter(0);
  await expect(charge).toHaveText("Warm Stone 0%");
  await expect
    .poll(
      async () => {
        await page.locator("#saveFarm").tap();
        return page.evaluate(
          (key) => JSON.parse(localStorage.getItem(key)!).survival.age,
          source.key,
        );
      },
      { timeout: 22_000 },
    )
    .toBeGreaterThan(3 * 192 + 4);
  await expect(charge).toHaveText("Warm Stone 0%");
  await enter(120);
  await expect
    .poll(
      async () =>
        Number(
          (await charge.textContent())?.match(/Warm Stone (\d+)%/)?.[1] ?? 0,
        ),
      {
        timeout: 22_000,
      },
    )
    .toBeGreaterThan(0);
});
