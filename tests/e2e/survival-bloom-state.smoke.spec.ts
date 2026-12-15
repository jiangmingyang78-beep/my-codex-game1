import { expect, test } from "./browser-fixture";

test("Survival bloom copies real scene pixels without repeating private canvas state writes", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const proto = CanvasRenderingContext2D.prototype;
    const counts = new WeakMap<CanvasRenderingContext2D, number>();
    for (const key of ["globalCompositeOperation", "imageSmoothingEnabled", "filter"]) {
      const descriptor = Object.getOwnPropertyDescriptor(proto, key);
      if (!descriptor?.set) continue;
      Object.defineProperty(proto, key, {
        ...descriptor,
        set(this: CanvasRenderingContext2D, value) {
          if (this.canvas.width === 96 && this.canvas.height === 56)
            counts.set(this, (counts.get(this) ?? 0) + 1);
          descriptor.set!.call(this, value);
        },
      });
    }
    const draw = proto.drawImage;
    const probe = { frames: 0, first: 0, last: 0, comparisons: 0, equal: true };
    Reflect.set(window, "bloomStateProbe", probe);
    proto.drawImage = function (image: CanvasImageSource, ...bounds: number[]) {
      Reflect.apply(draw, this, [image, ...bounds]);
      if (
        probe.frames >= 25 ||
        !(image instanceof HTMLCanvasElement) ||
        image.id !== "game" ||
        this.canvas.width !== 96 ||
        this.canvas.height !== 56
      ) return;
      probe.frames++;
      probe.last = counts.get(this) ?? 0;
      if (probe.frames === 1) probe.first = probe.last;
      if (probe.frames !== 1 && probe.frames !== 25) return;
      const comparison = document.createElement("canvas");
      comparison.width = 96;
      comparison.height = 56;
      const ctx = comparison.getContext("2d")!;
      ctx.globalCompositeOperation = "copy";
      ctx.imageSmoothingEnabled = true;
      ctx.filter = "brightness(.7) contrast(2.4) blur(.6px)";
      Reflect.apply(draw, ctx, [image, ...bounds]);
      const target = this.getImageData(0, 0, 96, 56).data;
      const reference = ctx.getImageData(0, 0, 96, 56).data;
      if (!target.every((value, i) => value === reference[i])) probe.equal = false;
      probe.comparisons++;
    };
  });
  await page.goto("/survival.html");
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("52");
  await page.locator("#createWorld").click();
  await expect(page.locator("#mapCoordinates")).toHaveText("5, 16");
  const read = () => page.evaluate(() => Reflect.get(window, "bloomStateProbe"));
  await expect.poll(async () => (await read()).frames).toBe(25);
  const captured = await read();
  expect(captured.comparisons).toBe(2);
  expect(captured.equal).toBe(true);
  expect(captured.last - captured.first).toBe(0);
});
