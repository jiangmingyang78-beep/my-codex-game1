import { expect, test } from "./browser-fixture";

test("Using an empty tile with Hand selected explains what to try", async ({
  page,
}) => {
  test.setTimeout(50_000);
  await page.goto("/");
  await page.locator('[data-ocid="title.survival_button"]').click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");

  const bounds = await page.locator("#game").boundingBox();
  if (!bounds) throw new Error("Survival canvas is missing");
  const x = bounds.x + (176 * bounds.width) / 384;
  const y = bounds.y + bounds.height / 2;
  const save = async () => {
    await page.locator("#saveFarm").click();
    return page.evaluate(() => {
      const key = Object.keys(localStorage).find(
        (entry) =>
          entry.includes("emberwood-survival-1") && entry.endsWith("-52"),
      );
      if (!key) throw new Error("Missing Survival save");
      const { survival } = JSON.parse(localStorage.getItem(key)!);
      return {
        stock: survival.stock,
        water: survival.water,
        plots: survival.plots,
        builds: survival.builds,
      };
    });
  };
  const before = await save();

  await page.mouse.click(x, y);
  const feedback = page.locator("#message");
  const hint = "Nothing to use here. Try a crop, animal, or camp facility.";
  await expect(feedback).toHaveText(hint, { timeout: 2500 });
  expect(await save()).toEqual(before);

  await page.mouse.click(x, y, { button: "right" });
  await expect(feedback).toContainText("Soil tilled");
  const tilled = await save();
  expect(Object.values(tilled.plots)).toEqual([
    expect.objectContaining({ crop: null }),
  ]);
  await page.mouse.move(x, y);
  await page.keyboard.press("e");
  const after = await save();
  expect(Object.values(after.plots)).toEqual([
    expect.objectContaining({ crop: "zuowu-0001" }),
  ]);
  expect(after.stock["cailiao-0004"]).toBe(before.stock["cailiao-0004"] - 1);
});
