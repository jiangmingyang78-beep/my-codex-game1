import { expect, test } from "./browser-fixture";

test.use({ hasTouch: true, viewport: { width: 390, height: 780 } });

test("The missing-bread hint names a campfire control a touch player can tap", async ({
  page,
}) => {
  test.setTimeout(85_000);
  const start = page.locator('[data-ocid="title.survival_button"]');
  await page.goto("/");
  await start.tap();
  await page.locator("#openWorld").tap();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").tap();
  await page.locator("#saveFarm").tap();
  await page.goto("/");
  const key = await page.evaluate(() => {
    const key = Object.keys(localStorage).find(
      (id) => id.includes("emberwood-survival-1") && id.endsWith("-52"),
    )!;
    const file = JSON.parse(localStorage.getItem(key)!);
    file.hero.hp = 6;
    file.survival.fuel = 90;
    file.survival.stock["cailiao-0006"] = 0;
    file.survival.stock["shiwu-0002"] = 0;
    localStorage.setItem(key, JSON.stringify(file));
    return key;
  });
  await start.tap();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16", {
    timeout: 18_000,
  });
  const canvas = page.locator("#game");
  const box = (await canvas.boundingBox())!;
  await canvas.tap({
    position: { x: (208 * box.width) / 384, y: box.height / 2 },
  });
  await expect(page.locator("#message")).toHaveText(
    "Need Wheat ×2 to bake Bread. Open the Technology tree for campfire options.",
  );
  await page.getByRole("button", { name: /Technology tree/ }).tap();
  await expect(page.locator("#techDialog")).toBeVisible();
  const saved = await page.evaluate(
    (id) => JSON.parse(localStorage.getItem(id)!).survival.stock,
    key,
  );
  expect(saved["cailiao-0006"]).toBe(0);
  expect(saved["shiwu-0002"] ?? 0).toBe(0);
});
