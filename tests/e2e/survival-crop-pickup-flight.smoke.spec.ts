import { expect, test } from "./browser-fixture";

const key = "emberwood-survival-1:g6-52";
const cell = "804";
const wheat = "cailiao-0006";
const seeds = "cailiao-0004";

test("A real wheat harvest completes its pickup flight and saves each item once", async ({
  page,
}) => {
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  const before = await page.evaluate(
    ({ key, cell, wheat, seeds }) => {
      const save = JSON.parse(localStorage.getItem(key)!);
      const { survival } = save;
      survival.plots[cell] = {
        contentId: "sheshi-0005",
        crop: "zuowu-0001",
        growth: 24,
        water: 3,
      };
      localStorage.setItem(key, JSON.stringify(save));
      return [survival.stock[wheat] ?? 0, survival.stock[seeds] ?? 0];
    },
    { key, cell, wheat, seeds },
  );
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  const canvas = page.locator("#game");
  const box = await canvas.boundingBox();
  if (!box) throw new Error("Missing Survival canvas");
  await page.mouse.click(
    box.x + (176 * box.width) / 384,
    box.y + box.height / 2,
  );
  await expect(page.locator("#message")).toHaveText("Harvested a crop.");
  await expect(page.locator("#pickupList")).toContainText(/Wheat ×2/);
  await expect(page.locator("#pickupList")).toContainText(/Seeds ×2/);
  await page.locator("#saveFarm").click();
  const read = () =>
    page.evaluate(
      ({ key, cell, wheat, seeds }) => {
        const { survival } = JSON.parse(localStorage.getItem(key)!);
        return [
          survival.stock[wheat],
          survival.stock[seeds],
          survival.plots[cell].crop,
        ];
      },
      { key, cell, wheat, seeds },
    );
  const expected = [before[0] + 2, before[1] + 2, null];
  expect(await read()).toEqual(expected);
  await page.reload();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.locator("#saveFarm").click();
  expect(await read()).toEqual(expected);
});
