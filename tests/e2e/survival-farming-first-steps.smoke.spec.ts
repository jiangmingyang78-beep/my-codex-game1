import { type Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

async function freshPlot(page: Page) {
  await page.goto("/");
  await page.locator('[data-ocid="title.survival_button"]').click();
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  const canvas = page.locator("#game");
  const bounds = await canvas.boundingBox();
  if (!bounds) throw new Error("Survival canvas is missing");

  const read = () =>
    page.evaluate(() => {
      const key = Object.keys(localStorage).find(
        (entry) => entry.includes("emberwood-survival-1") && entry.endsWith("-52"),
      );
      return key ? JSON.parse(localStorage.getItem(key) ?? "null") : null;
    });
  await page.locator("#saveFarm").click();
  const { hero, survival } = await read();
  expect(Object.keys(survival.plots)).toHaveLength(0);

  // In seed 52 the grass immediately left of spawn is within reach.
  const at = {
    x: bounds.x + ((192 - 16) * bounds.width) / 384,
    y: bounds.y + (112 * bounds.height) / 224,
  };
  expect(hero).toMatchObject({ x: 88, y: 264 });
  await page.mouse.click(at.x, at.y, { button: "right" });
  const plot = async () => {
    const { survival } = await read();
    return Object.values(survival.plots)[0];
  };
  await expect.poll(plot).toMatchObject({ crop: null, water: 0 });
  return { at, plot, read, message: page.locator("#message") };
}

test("With Hand selected, E plants on a tilled plot", async ({ page }) => {
  const { at, plot, read } = await freshPlot(page);
  const before = (await read()).survival.stock["cailiao-0004"];
  await page.mouse.move(at.x, at.y);
  await page.keyboard.press("e");
  await expect.poll(plot).toMatchObject({ crop: "zuowu-0001" });
  expect((await read()).survival.stock["cailiao-0004"]).toBe(before - 1);
});

test("Tilling explains how to sow the next crop", async ({ page }) => {
  const { message } = await freshPlot(page);
  await expect(message).toHaveText("Soil tilled. Tap the plot or press E to plant Seeds.");
});

test("Inspecting newly planted wheat identifies the next tool while soil is dry", async ({ page }) => {
  const { at, plot, message } = await freshPlot(page);
  await page.mouse.click(at.x, at.y);
  await expect(message).toHaveText("Wheat planted. Use the Watering Can if the soil is dry.");
  await expect.poll(plot).toMatchObject({ crop: "zuowu-0001", water: 0 });
  await page.mouse.click(at.x, at.y);
  await expect(message).toHaveText("Wheat 0% grown. Use the Watering Can on this plot.");
});

test("Watering shows when wheat grows and doesn't spend water while the soil is wet", async ({ page }) => {
  const { at, plot, read, message } = await freshPlot(page);
  await page.mouse.click(at.x, at.y);
  await expect.poll(plot).toMatchObject({ crop: "zuowu-0001" });
  const water = page.locator("#quickSlots").getByRole("button", { name: /Watering Can/i });
  await expect(water).toHaveAccessibleName(/×6/);
  await water.click();
  await page.mouse.click(at.x, at.y);
  await expect(message).toHaveText("Watered wheat. It grows in daylight while the soil is moist.");
  await expect(water).toHaveAccessibleName(/×5/);
  const stock = (await read()).survival.stock;
  await page.mouse.click(at.x, at.y);
  await expect(message).toHaveText("The soil is already wet.");
  await expect(water).toHaveAccessibleName(/×5/);
  expect((await read()).survival.stock).toEqual(stock);
});
