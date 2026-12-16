import { expect, test } from "./browser-fixture";

test("Survival's Canvas sky halos do not rewrite already-on smoothing", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const proto = CanvasRenderingContext2D.prototype;
    const smoothing = Object.getOwnPropertyDescriptor(
      proto,
      "imageSmoothingEnabled",
    )!;
    const alpha = Object.getOwnPropertyDescriptor(proto, "globalAlpha")!;
    const redundant = new WeakMap<CanvasRenderingContext2D, number>();
    Object.defineProperty(proto, "globalAlpha", {
      ...alpha,
      set(this: CanvasRenderingContext2D, value: number) {
        redundant.set(this, 0);
        alpha.set!.call(this, value);
      },
    });
    Object.defineProperty(proto, "imageSmoothingEnabled", {
      ...smoothing,
      set(this: CanvasRenderingContext2D, value: boolean) {
        if (value && this.imageSmoothingEnabled)
          redundant.set(this, (redundant.get(this) ?? 0) + 1);
        smoothing.set!.call(this, value);
      },
    });
    const probe = {
      halos: 0,
      repeatWrites: 0,
      comparisons: 0,
      samePixels: true,
    };
    Reflect.set(window, "skyHaloProbe", probe);
    const draw = proto.drawImage;
    proto.drawImage = function (image: CanvasImageSource, ...bounds: number[]) {
      if (
        probe.halos >= 24 ||
        this.canvas.id !== "game" ||
        this.globalCompositeOperation !== "screen" ||
        !(image instanceof HTMLCanvasElement) ||
        image.width !== 128 ||
        image.height !== 128 ||
        bounds.length !== 4
      )
        return Reflect.apply(draw, this, [image, ...bounds]);
      probe.halos++;
      probe.repeatWrites += redundant.get(this) ?? 0;
      if (probe.halos !== 1 && probe.halos !== 24)
        return Reflect.apply(draw, this, [image, ...bounds]);
      const width = this.canvas.width;
      const height = this.canvas.height;
      const before = this.getImageData(0, 0, width, height);
      Reflect.apply(draw, this, [image, ...bounds]);
      const after = this.getImageData(0, 0, width, height);
      this.putImageData(before, 0, 0);
      // Reference path: old renderer set smoothing even if it was already on.
      smoothing.set!.call(this, true);
      Reflect.apply(draw, this, [image, ...bounds]);
      const reference = this.getImageData(0, 0, width, height);
      probe.samePixels &&= reference.data.every(
        (value, i) => value === after.data[i],
      );
      probe.comparisons++;
    };
  });
  await page.goto("/survival.html?renderer=canvas");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  const sample = () => page.evaluate(() => Reflect.get(window, "skyHaloProbe"));
  await expect.poll(async () => (await sample()).halos).toBe(24);
  expect(await sample()).toEqual({
    halos: 24,
    repeatWrites: 0,
    comparisons: 2,
    samePixels: true,
  });
});
