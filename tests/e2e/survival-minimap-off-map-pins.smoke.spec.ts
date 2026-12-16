import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";

test("Survival displays an off-map arrow only for the current destination", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const stats = { count: 0, angle: 0 };
    Reflect.set(window, "testMinimapArrows", stats);
    const prototype = CanvasRenderingContext2D.prototype;
    const rotate = prototype.rotate;
    prototype.rotate = function (angle) {
      if (this.canvas.id === "map") {
        stats.count++;
        stats.angle = angle;
      }
      return rotate.call(this, angle);
    };
  });
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.survival.landmarks = [{ x: 80, y: 16, kind: "mine" }];
    save.survival.landmarkTarget = "camp";
    localStorage.setItem(key, JSON.stringify(save));
  }, slot);
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  const read = () =>
    page.evaluate(() => Reflect.get(window, "testMinimapArrows"));
  expect((await read()).count).toBe(0);
  const route = page.locator("#landmarkTarget");
  await route.selectOption("80,16");
  await expect.poll(async () => (await read()).count).toBeGreaterThan(0);
  expect(Math.abs((await read()).angle)).toBeLessThan(0.1);
  await expect(page.locator("#landmarkBearing")).toHaveText("East · 75 tiles");
  await route.selectOption("camp");
  await expect(page.locator("#landmarkBearing")).toHaveText("East · 1 tile");
  const start = (await read()).count;
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
  );
  expect((await read()).count).toBe(start);
});
