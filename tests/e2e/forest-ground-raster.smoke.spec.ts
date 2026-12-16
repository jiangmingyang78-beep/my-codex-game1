import { createHash } from "node:crypto";
import { expect, test } from "./browser-fixture";

type TerrainWindow = Window & { forestTerrainPixels?: Uint8ClampedArray };

test("Forest Edge paints the same terrain raster before drawing wildlife and props", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const original = CanvasRenderingContext2D.prototype.drawImage;
    const frame = window as TerrainWindow;
    CanvasRenderingContext2D.prototype.drawImage = function (
      this: CanvasRenderingContext2D,
      source: CanvasImageSource,
      ...args: number[]
    ) {
      if (
        !frame.forestTerrainPixels &&
        source instanceof HTMLCanvasElement &&
        source.width === 576 &&
        source.height === 352 &&
        args.length === 2 &&
        this.canvas.closest(".forest-map")
      ) {
        frame.forestTerrainPixels = source
          .getContext("2d")!
          .getImageData(0, 0, source.width, source.height).data;
      }
      Reflect.apply(original, this, [source, ...args]);
    };
  });
  await page.goto("/forest-edge.html");
  await expect(page.locator(".forest-map canvas")).toBeVisible();
  await page.waitForFunction(
    () => (window as TerrainWindow).forestTerrainPixels,
  );
  const raster = await page.evaluate(() =>
    Array.from((window as TerrainWindow).forestTerrainPixels!),
  );
  expect(raster.length).toBe(576 * 352 * 4);
  expect(createHash("sha256").update(Buffer.from(raster)).digest("hex")).toBe(
    "9dce46b88e54ee976978980d560641d8fd56e829287a76b6553f1bdf3a4c7ba7",
  );
});
