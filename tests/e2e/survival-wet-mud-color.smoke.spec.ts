import { expect, test } from "./browser-fixture";

test("Survival rain still darkens two exposed mud banks to the same tint", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const tiles = new Set<string>();
    Reflect.set(window, "saturatedMud", tiles);
    const fill = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
      if (
        this.canvas.id === "game" &&
        w === 16 &&
        h === 16 &&
        this.fillStyle === "rgba(14, 22, 29, 0.42)"
      ) tiles.add([x, y].join(","));
      return fill.call(this, x, y, w, h);
    };
  });
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find((k) => k.startsWith("emberwood-survival-1") && k.endsWith("-42"));
    if (!key) throw new Error("Missing test world");
    const save = JSON.parse(localStorage.getItem(key)!);
    Object.assign(save.hero, { x: 133 * 16 + 8, y: -100 * 16 + 8 });
    save.survival.weather = { weatherId: "heavy_rain", remainingSec: 90 };
    localStorage.setItem(key, JSON.stringify(save));
  });
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("133, -100");
  await expect.poll(() => page.evaluate(() => Reflect.get(window, "saturatedMud").size), {
    timeout: 12_000,
  }).toBe(2);
});
