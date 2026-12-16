import { expect, test } from "./browser-fixture";

const slot = "emberwood-survival-1:g6-52";

test("The completed camp project sprites draw after Survival reload", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const seen = {
      mat: false,
      stakes: false,
      trough: false,
      beacon: false,
      berry: false,
    };
    Reflect.set(window, "testCampProjectArt", seen);
    const prototype = CanvasRenderingContext2D.prototype;
    const original = prototype.fillRect;
    prototype.fillRect = function (x, y, width, height) {
      if (this.canvas.id === "game") {
        if (this.fillStyle === "#704a4c" && width === 16 && height === 4)
          seen.mat = true;
        if (this.fillStyle === "#87674e" && width === 3 && height === 7)
          seen.stakes = true;
        if (this.fillStyle === "#34282f" && width === 6 && height === 4)
          seen.trough = true;
        if (this.fillStyle === "#80684e" && width === 4 && height === 11)
          seen.beacon = true;
        if (this.fillStyle === "#e5879e" && width === 2 && height === 2)
          seen.berry = true;
      }
      return original.call(this, x, y, width, height);
    };
  });
  const read = () =>
    page.evaluate(() => Reflect.get(window, "testCampProjectArt"));
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.locator("#saveFarm").click();
  expect(await read()).toEqual({
    mat: false,
    stakes: false,
    trough: false,
    beacon: false,
    berry: false,
  });

  await page.goto("/env.json");
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.survival.campProjects = {
      windHearth: { stone: 6, wood: 2 },
      kiln: { stone: 5, clay: 2 },
      dryingRack: { wood: 4, fiber: 2 },
      watchPyre: { wood: 6, copper: 2, ember_dust: 1 },
      berryFeeder: { wood: 2, berry: 2 },
      restCorner: { wheat: 4, wool: 2 },
      stakes: { wood: 8, iron: 2, ember_dust: 2 },
      feedingTrough: { copper: 2, wood: 3, egg: 2 },
    };
    localStorage.setItem(key, JSON.stringify(save));
  }, slot);
  await page.goto("/survival.html");
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await expect
    .poll(read)
    .toEqual({
      mat: true,
      stakes: true,
      trough: true,
      beacon: true,
      berry: true,
    });
});
