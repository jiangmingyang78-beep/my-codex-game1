import { expect, test } from "./browser-fixture";

test("a brazier ignites a raider and shows a two-pixel flame center on the production canvas", async ({ page }) => {
  await page.addInitScript(() => {
    const fill = CanvasRenderingContext2D.prototype.fillRect;
    let previous: { x: number; y: number } | undefined;
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
      if (this.canvas.id === "game" && w === 1 && h === 1 && this.fillStyle === "#ffe0a0") {
        if (previous && previous.x === x && previous.y + 1 === y) {
          Reflect.set(window, "survivalBurnIcon", true);
        }
        previous = { x, y };
      }
      return fill.call(this, x, y, w, h);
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
    const file = JSON.parse(localStorage.getItem(key)!);
    Object.assign(file.hero, { x: 88, y: 264, hp: 6 });
    Object.assign(file.survival, {
      age: 160,
      peacefulNight: false,
      cozyMode: false,
      weather: { weatherId: "clear", remainingSec: 90 },
      raid: { day: 1, stage: "active", warning: 3, budget: 1, remaining: 0, retryAt: 0 },
      raiders: [{ id: "ash_wolf", x: 136, y: 248, hp: 4, raidApproachReached: true }],
    });
    file.survival.builds[808] = "jianzhu-0009";
    localStorage.setItem(key, JSON.stringify(file));
    localStorage.setItem("emberwood-auto-attack", "off");
  }, key);
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await expect
    .poll(() => page.evaluate(() => Reflect.get(window, "survivalBurnIcon")), { timeout: 10_000 })
    .toBe(true);
});
