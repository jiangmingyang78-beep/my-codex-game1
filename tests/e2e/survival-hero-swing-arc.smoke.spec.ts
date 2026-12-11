import { expect, test } from "./browser-fixture";

test("the Survival hero still draws the worn blade arc only when swinging", async ({
  page,
}) => {
  await page.addInitScript(() => {
    localStorage.setItem("emberwood-auto-attack", "off");
    const fill = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
      if (
        this.canvas.id === "game" &&
        this.fillStyle === "#ffe1a7" &&
        this.globalAlpha < 1 &&
        w === 2 &&
        h === 1
      ) {
        Reflect.set(window, "survivalBladeArc", true);
      }
      return fill.call(this, x, y, w, h);
    };
  });
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  const hasArc = () =>
    page.evaluate(() => Boolean(Reflect.get(window, "survivalBladeArc")));
  expect(await hasArc()).toBe(false);
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement)
      document.activeElement.blur();
  });
  await page.keyboard.press("Space", { delay: 250 });
  await expect.poll(hasArc).toBe(true);
});
