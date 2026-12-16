import { expect, test } from "./browser-fixture";

test("A cold bread recipe points to the hearth fuel control and works after fueling", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  const slot = "emberwood-survival-1:g6-52";
  await page.evaluate((key) => {
    const file = JSON.parse(localStorage.getItem(key)!);
    file.survival.fuel = 0;
    file.survival.stock["cailiao-0006"] = 2;
    file.survival.stock["cailiao-0001"] = 2;
    file.survival.stock["shiwu-0002"] = 0;
    localStorage.setItem(key, JSON.stringify(file));
  }, slot);
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  const read = () =>
    page.evaluate((key) => {
      const { stock } = JSON.parse(localStorage.getItem(key)!).survival;
      return [
        stock["cailiao-0006"],
        stock["cailiao-0001"],
        stock["shiwu-0002"] ?? 0,
      ];
    }, slot);
  const bread = page.locator('#recipeList button[data-craft="bread"]');
  await page.locator("#openPack").click();
  await expect(bread).toBeDisabled();
  await expect(bread).toHaveText(
    "At camp, open the Technology tree and add fuel.",
  );
  expect(await read()).toEqual([2, 2, 0]);
  await page.locator("#closePack").click();
  await page.getByRole("button", { name: /Technology tree/ }).click();
  await page.locator('#hearthControls button[data-fuel="wood"]').click();
  await page.locator("#closeTech").click();
  await page.locator("#openPack").click();
  await expect(bread).toBeEnabled();
  await bread.click();
  await expect.poll(read).toEqual([0, 1, 1]);
});
