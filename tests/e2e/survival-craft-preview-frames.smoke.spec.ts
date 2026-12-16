import { expect, test } from "./browser-fixture";

test("Survival craft draws each preview frame once and shows the result", async ({
  page,
}) => {
  await page.clock.install();
  await page.addInitScript(() => {
    const trace = { clears: 0, frames: [] as number[] };
    Reflect.set(window, "craftPreviewFrameTrace", trace);
    const proto = CanvasRenderingContext2D.prototype;
    const clear = proto.clearRect;
    const fill = proto.fillRect;
    proto.clearRect = function (x, y, w, h) {
      if (this.canvas.id === "craftCanvas") trace.clears++;
      return clear.call(this, x, y, w, h);
    };
    proto.fillRect = function (x, y, w, h) {
      if (
        this.canvas.id === "craftCanvas" &&
        y === 25 &&
        h === 1 &&
        this.fillStyle === "#daac68"
      )
        trace.frames.push(w);
      return fill.call(this, x, y, w, h);
    };
  });
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("52");
  await page.locator("#openPack").click();
  await page.evaluate(() => {
    const trace = Reflect.get(window, "craftPreviewFrameTrace");
    trace.clears = 0;
    trace.frames.length = 0;
  });
  await page
    .locator('#recipeList [data-recipe="seed"] [data-craft-batch]')
    .click();
  await page.clock.runFor(1100);
  await expect(page.locator("#packStatus")).toHaveText("Crafted 4 Seeds.");
  expect(
    await page.evaluate(() => Reflect.get(window, "craftPreviewFrameTrace")),
  ).toEqual({ clears: 6, frames: [6, 13, 19, 26, 32] });
});
