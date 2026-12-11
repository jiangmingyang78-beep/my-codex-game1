import { expect, test } from "./browser-fixture";

test("live Survival rain still paints clipped splash pixels", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
      if (
        this.canvas.id === "game" &&
        h === 1 &&
        this.globalAlpha > 0 &&
        this.globalAlpha < 1 &&
        ["#b9d6e6", "#e9cfe0", "#1e292a", "#dceef1"].includes(
          String(this.fillStyle),
        )
      ) {
        Reflect.set(
          window,
          "rainSplashRects",
          (Reflect.get(window, "rainSplashRects") ?? 0) + 1,
        );
      }
      return original.call(this, x, y, w, h);
    };
  });
  const key = "emberwood-survival-1:g6-52";
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.survival.weather = { weatherId: "heavy_rain", remainingSec: 90 };
    localStorage.setItem(key, JSON.stringify(save));
  }, key);
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await expect
    .poll(
      () => page.evaluate(() => Reflect.get(window, "rainSplashRects") ?? 0),
      { timeout: 12_000 },
    )
    .toBeGreaterThan(10);
});
