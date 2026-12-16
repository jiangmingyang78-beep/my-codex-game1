import { expect, test } from "./browser-fixture";

test("Forest Edge defers hidden map redraws without deferring walking or saving", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 420 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    const probe = { paints: 0, visible: undefined as boolean | undefined };
    Reflect.set(window, "forestMapPaintProbe", probe);
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = function (
      image,
      ...args: number[]
    ) {
      if (
        this.canvas.closest(".forest-map") &&
        image instanceof HTMLCanvasElement &&
        image.width === this.canvas.width &&
        image.height === this.canvas.height
      )
        probe.paints++;
      Reflect.apply(draw, this, [image, ...args]);
    };
    const Observer = window.IntersectionObserver;
    window.IntersectionObserver = class extends Observer {
      constructor(
        callback: IntersectionObserverCallback,
        options?: IntersectionObserverInit,
      ) {
        super((entries, observer) => {
          const last = entries.at(-1);
          if (last?.target.closest(".forest-map"))
            probe.visible = last.isIntersecting;
          callback(entries, observer);
        }, options);
      }
    };
  });
  await page.goto("/forest-edge.html");
  const map = page.locator(".forest-map canvas");
  const clock = page.locator(".forest-clock > span").first();
  const state = () =>
    page.evaluate(() => Reflect.get(window, "forestMapPaintProbe"));
  const pixels = () =>
    map.evaluate(async (canvas: HTMLCanvasElement) => {
      const data = canvas
        .getContext("2d")!
        .getImageData(0, 0, canvas.width, canvas.height).data;
      const hash = await crypto.subtle.digest("SHA-256", data);
      return Array.from(new Uint8Array(hash), (n) =>
        n.toString(16).padStart(2, "0"),
      ).join("");
    });
  await map.scrollIntoViewIfNeeded();
  await expect.poll(async () => (await state()).visible).toBe(true);
  const initial = await pixels();
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await expect.poll(async () => (await state()).visible).toBe(false);
  const { paints } = await state();
  for (const key of ["ArrowLeft", "ArrowRight", "ArrowLeft"])
    await page.keyboard.press(key);
  await expect(clock).toContainText("08:15");
  await expect(page.getByText("Progress saved on this device.")).toHaveCount(1);
  expect((await state()).paints - paints).toBe(0);
  expect(await pixels()).toBe(initial);

  await map.scrollIntoViewIfNeeded();
  await expect.poll(async () => (await state()).visible).toBe(true);
  expect((await state()).paints - paints).toBe(1);
  const revealed = await pixels();
  expect(revealed).not.toBe(initial);
  await page.reload();
  await expect(clock).toContainText("08:15");
  await expect.poll(pixels).toBe(revealed);
});
