import { expect, test } from "./browser-fixture";

const key = "emberwood-survival-1:g6-52";
const game = "/survival.html";

test("the eastern ice raid draws its arrow in the real world and peaceful mode hides it", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Reflect.set(window, "iceRaidStrokes", 0);
    const original = CanvasRenderingContext2D.prototype.stroke;
    CanvasRenderingContext2D.prototype.stroke = function (...args: []) {
      if (
        this.canvas.id === "game" &&
        this.strokeStyle === "#9de7fb" &&
        this.lineWidth === 2
      )
        Reflect.set(
          window,
          "iceRaidStrokes",
          Reflect.get(window, "iceRaidStrokes") + 1,
        );
      return original.apply(this, args);
    };
  });
  await page.goto(game);
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    Object.assign(save.survival, {
      age: 116,
      winterDay: 1,
      peacefulNight: false,
      cozyMode: false,
      raid: {
        day: 1,
        stage: "waiting",
        warning: 0,
        budget: 0,
        remaining: 0,
        retryAt: 0,
      },
      weather: { weatherId: "clear", remainingSec: 80 },
    });
    localStorage.setItem(key, JSON.stringify(save));
  }, key);
  await page.goto(game);
  await expect(page.locator("#forecastText")).toContainText(
    "Tonight: East · Weak to thin ice",
  );
  await page.locator("#saveFarm").click();
  await page.goto("/env.json");
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    const { x, y } = save.survival.raid.approach;
    Object.assign(save.hero, { x: x * 16 + 8, y: y * 16 + 8 });
    localStorage.setItem(key, JSON.stringify(save));
  }, key);
  await page.goto(game);
  const strokes = () =>
    page.evaluate(() => Reflect.get(window, "iceRaidStrokes"));
  await expect.poll(strokes).toBeGreaterThan(0);

  await page.goto("/env.json");
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.survival.peacefulNight = true;
    localStorage.setItem(key, JSON.stringify(save));
  }, key);
  await page.goto(game);
  await expect(page.locator("#forecastText")).toHaveText("Peaceful nights");
  const before = await strokes();
  await page.waitForTimeout(500);
  expect(before).toBe(0);
  expect(await strokes()).toBe(0);
});
