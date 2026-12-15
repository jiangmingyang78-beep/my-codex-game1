import { expect, test } from "./browser-fixture";

test("Survival draws the same ice-hole and cultivated captions on the production canvas", async ({ page }) => {
  await page.addInitScript(() => {
    const fillRect = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function (...args) {
      if (this.canvas.id === "game" && this.fillStyle === "#c6e2eb") {
        Reflect.set(window, "iceHoleFill", args);
      }
      return fillRect.apply(this, args);
    };
    const draw = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      if (this.canvas.id === "game") Reflect.set(window, "tileCursorCaption", args[0]);
      return draw.apply(this, args);
    };
  });
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate(() => {
    const key = "emberwood-survival-1:g6-52";
    const state = JSON.parse(localStorage.getItem(key)!);
    state.survival.iceFishingLayout = { spots: [{ x: 4, y: 16, dx: -1, dy: 0 }] };
    state.survival.plants.push(["fusang_sapling", 4, 15, 2]);
    localStorage.setItem(key, JSON.stringify(state));
  });
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  const box = (await page.locator("#game").boundingBox())!;
  const read = () => page.evaluate(() => Reflect.get(window, "tileCursorCaption"));
  await page.mouse.move(box.x + box.width * 176 / 384, box.y + box.height / 2);
  await expect.poll(read).toBe("Ice Fishing");
  await expect
    .poll(() => page.evaluate(() => Reflect.get(window, "iceHoleFill")))
    .toEqual([66, 260, 12, 8]);
  await page.mouse.move(box.x + box.width * 176 / 384, box.y + box.height * 96 / 224);
  await expect.poll(read).toBe("Fusang");
});
