import { expect, test } from "./browser-fixture";

test("Survival keeps the blocked fence mark opaque and removes it on a valid tile", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const proto = CanvasRenderingContext2D.prototype;
    const stroke = proto.stroke;
    proto.stroke = function (...args) {
      if (this.strokeStyle === "#ff9c91")
        Reflect.set(window, "fenceRejected", this.globalAlpha);
      return Reflect.apply(stroke, this, args);
    };
    const draw = proto.drawImage;
    proto.drawImage = function (image, ...args) {
      if (this.globalAlpha === 0.65 && args.length === 2 && this.canvas.id === "game")
        Reflect.set(window, "fenceAllowed", true);
      return Reflect.apply(draw, this, [image, ...args]);
    };
  });
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  await page.keyboard.press("4");
  await page.locator("#blueprintBtn").click();
  await page.locator('#blueprintList [data-plan="fence"]').click();

  const canvas = (await page.locator("#game").boundingBox())!;
  const hover = (offset: number) => page.mouse.move(
    canvas.x + ((192 + offset) * canvas.width) / 384,
    canvas.y + (112 * canvas.height) / 224,
  );
  await hover(144);
  await expect.poll(() => page.evaluate(() => Reflect.get(window, "fenceRejected"))).toBe(1);
  await hover(-16);
  await expect.poll(() => page.evaluate(() => Reflect.get(window, "fenceAllowed"))).toBe(true);
  await page.evaluate(() => Reflect.set(window, "fenceRejected", null));
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => Reflect.get(window, "fenceRejected"))).toBeNull();
});
