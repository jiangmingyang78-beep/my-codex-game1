import { expect, test } from "./browser-fixture";

test("An empty tilled plot shows how to replace Seeds and plants after crafting", async ({
  page,
}) => {
  const key = "emberwood-survival-1:g6-52";
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate((slot) => {
    const raw = localStorage.getItem(slot);
    if (!raw) throw new Error("Expected disposable Survival save");
    const save = JSON.parse(raw);
    save.survival.stock["cailiao-0004"] = 0;
    save.survival.stock["cailiao-0006"] = 1;
    save.survival.plots["804"] = { crop: null, water: 0, growth: 0 };
    localStorage.setItem(slot, JSON.stringify(save));
  }, key);
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  const frame = await page.locator("#game").boundingBox();
  if (!frame) throw new Error("Missing Survival canvas");
  const plot = () =>
    page.mouse.click(
      frame.x + (176 * frame.width) / 384,
      frame.y + frame.height / 2,
    );
  const save = async () => {
    await page.locator("#saveFarm").click();
    return page.evaluate((slot) => {
      const raw = localStorage.getItem(slot);
      if (!raw) throw new Error("Expected disposable Survival save");
      const { survival } = JSON.parse(raw);
      return {
        crop: survival.plots["804"].crop,
        seeds: survival.stock["cailiao-0004"],
        wheat: survival.stock["cailiao-0006"],
      };
    }, key);
  };
  await page.keyboard.press("1");
  await plot();
  await expect(page.locator("#message")).toHaveText(
    "No Seeds. Craft Seeds from Wheat in your pack, or harvest ripe wheat.",
  );
  expect(await save()).toEqual({ crop: null, seeds: 0, wheat: 1 });
  await page.locator("#openPack").click();
  await page.locator('#recipeList [data-recipe="seed"] [data-craft]').click();
  await expect(page.locator("#packStatus")).toHaveText("Crafted 2 Seeds.");
  await page.locator("#closePack").click();
  await page.keyboard.press("1");
  await plot();
  await expect(page.locator("#message")).toHaveText(
    "Wheat planted. Use the Watering Can if the soil is dry.",
  );
  expect(await save()).toEqual({ crop: "zuowu-0001", seeds: 1, wheat: 0 });
  await page.reload();
  expect(await save()).toEqual({ crop: "zuowu-0001", seeds: 1, wheat: 0 });
});
