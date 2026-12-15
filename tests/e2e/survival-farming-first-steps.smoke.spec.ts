import type { Page } from "@playwright/test";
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
        (entry) =>
          entry.includes("emberwood-survival-1") && entry.endsWith("-52"),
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
  await expect(message).toHaveText(
    "Soil tilled. Tap the plot or press E to plant Seeds.",
  );
});

test("Inspecting newly planted wheat identifies the next tool while soil is dry", async ({
  page,
}) => {
  const { at, plot, message } = await freshPlot(page);
  await page.mouse.click(at.x, at.y);
  await expect(message).toHaveText("Wheat planted. Use the Watering Can if the soil is dry.");
  await expect.poll(plot).toMatchObject({ crop: "zuowu-0001", water: 0 });
  await page.mouse.click(at.x, at.y);
  await expect(message).toHaveText(
    "Wheat 0% grown. Use the Watering Can on this plot.",
  );
});

test("Watering shows when wheat grows and doesn't spend water while the soil is wet", async ({
  page,
}) => {
  const { at, plot, read, message } = await freshPlot(page);
  await page.mouse.click(at.x, at.y);
  await expect.poll(plot).toMatchObject({ crop: "zuowu-0001" });
  const water = page
    .locator("#quickSlots")
    .getByRole("button", { name: /Watering Can/i });
  await expect(water).toHaveAccessibleName(/Watering Can · Water 6\/6$/);
  await expect(water.locator(".slot-count")).toHaveText("6/6");
  await expect(
    page.locator("#quickSlots").getByRole("button", {
      name: /Seeds ×\d+$/,
    }),
  ).toBeVisible();
  await water.click();
  await page.mouse.click(at.x, at.y);
  await expect(message).toHaveText(
    "Watered wheat · 21 s of soil moisture. Wheat grows in daylight.",
  );
  await expect(water).toHaveAccessibleName(/Watering Can · Water 5\/6$/);
  await expect(water.locator(".slot-count")).toHaveText("5/6");
  const stock = (await read()).survival.stock;
  await page.mouse.click(at.x, at.y);
  await expect(message).toHaveText(
    /^Soil is already moist · (?:[3-9]|1[0-9]|2[01]) s stored\. No water used\.$/,
  );
  await expect(water).toHaveAccessibleName(/Watering Can · Water 5\/6$/);
  await expect(water.locator(".slot-count")).toHaveText("5/6");
  expect((await read()).survival.stock).toEqual(stock);
});

test("An empty Watering Can reads 0/6 and the ordinary well restores 6/6", async ({
  page,
}) => {
  const { read } = await freshPlot(page);
  await page.goto("/");
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find(
      (entry) =>
        entry.includes("emberwood-survival-1") && entry.endsWith("-52"),
    );
    if (!key) throw new Error("Missing seed 52 save");
    const state = JSON.parse(localStorage.getItem(key) ?? "null");
    Object.assign(state.hero, { x: 152, y: 216 });
    state.survival.stock["cailiao-0005"] = 0;
    localStorage.setItem(key, JSON.stringify(state));
  });
  await page.locator('[data-ocid="title.survival_button"]').click();
  await expect(page.locator("#mapCoordinates")).toHaveText("9, 13");
  const well = await page.locator("#game").boundingBox();
  if (!well) throw new Error("Missing Survival canvas");
  const water = page.locator("#quickSlots").getByRole("button", {
    name: /Watering Can/i,
  });
  await expect(water).toHaveAccessibleName(/Watering Can · Water 0\/6$/);
  await expect(water.locator(".slot-count")).toHaveText("0/6");
  await water.click();
  await page.mouse.click(
    well.x + ((192 + 16) * well.width) / 384,
    well.y + (112 * well.height) / 224,
  );
  await expect(page.locator("#message")).toHaveText("Watering Can refilled: 6/6.");
  await expect(water).toHaveAccessibleName(/Watering Can · Water 6\/6$/);
  await expect(water.locator(".slot-count")).toHaveText("6/6");
  await expect
    .poll(async () => (await read()).survival.stock["cailiao-0005"])
    .toBe(6);
  await page.reload();
  await expect(water).toHaveAccessibleName(/Watering Can · Water 6\/6$/);
});

test("Right-clicking an existing tilled plot explains how to tend it", async ({
  page,
}) => {
  const { at, plot, read, message } = await freshPlot(page);
  const before = (await read()).survival;
  await page.mouse.click(at.x, at.y, { button: "right" });
  await expect(message).toHaveText(
    "Plot already tilled. Tap it or press E with Hand to tend it.",
  );
  await page.locator("#saveFarm").click();
  const rejected = (await read()).survival;
  expect(rejected.plots).toEqual(before.plots);
  expect(rejected.stock).toEqual(before.stock);
  await page.mouse.click(at.x, at.y);
  await expect.poll(plot).toMatchObject({ crop: "zuowu-0001" });
  await page.reload();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await expect.poll(plot).toMatchObject({ crop: "zuowu-0001" });
});

test("An explicit seed slot names untilled and occupied ground without spending a seed", async ({
  page,
}) => {
  const { at, plot, read, message } = await freshPlot(page);
  const seeds = page.locator("#quickSlots").getByRole("button", {
    name: /Seeds .*\d+$/,
  });
  await seeds.click();
  const stock = () => read().then((state) => state.survival.stock["cailiao-0004"]);
  const before = await stock();
  const canvas = (await page.locator("#game").boundingBox())!;
  await page.mouse.click(at.x - canvas.width / 24, at.y);
  await expect(message).toHaveText("Hoe fertile grass before sowing Seeds here.");
  expect(await stock()).toBe(before);
  await page.mouse.click(at.x, at.y);
  await expect.poll(plot).toMatchObject({ crop: "zuowu-0001" });
  expect(await stock()).toBe(before - 1);
  await page.mouse.click(at.x, at.y);
  await expect(message).toHaveText("This plot is occupied. Choose an empty tilled plot.");
  expect(await stock()).toBe(before - 1);
});
