import { expect, test } from "./browser-fixture";
import { expectForestStill } from "./forest-motion";

for (const variant of [
  "elapsed-step",
  "same-step",
  "reduced-while-hidden",
] as const) {
  test(`Forest Edge coalesces map reentry: ${variant}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 420 });
    await page.clock.install();
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.addInitScript((variant) => {
      const probe = {
        visible: undefined as boolean | undefined,
        paints: 0,
        hiddenPaints: 0,
        atObserver: -1,
        atFrame: -1,
      };
      Reflect.set(window, "forestReveal", probe);
      let observingReveal = false;
      let lastPaintTime = 0;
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
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = (callback) => {
        const isReveal = observingReveal;
        return raf((now) => {
          const before = probe.paints;
          const stamp =
            isReveal && variant === "same-step" ? lastPaintTime : now;
          callback(stamp);
          const paints = probe.paints - before;
          if (paints > 0) lastPaintTime = stamp;
          if (isReveal) probe.atFrame = paints;
        });
      };
      const Observer = window.IntersectionObserver;
      window.IntersectionObserver = class extends Observer {
        constructor(
          callback: IntersectionObserverCallback,
          options?: IntersectionObserverInit,
        ) {
          super((entries, observer) => {
            const last = entries.at(-1);
            if (!last?.target.closest(".forest-map")) {
              callback(entries, observer);
              return;
            }
            observingReveal = probe.visible === false && last.isIntersecting;
            probe.visible = last.isIntersecting;
            const before = probe.paints;
            callback(entries, observer);
            if (observingReveal) probe.atObserver = probe.paints - before;
            if (!probe.visible) probe.hiddenPaints = probe.paints;
            observingReveal = false;
          }, options);
        }
      };
    }, variant);
    const probe = () =>
      page.evaluate(() => Reflect.get(window, "forestReveal"));
    await page.goto("/forest-edge.html");
    const map = page.locator(".forest-map canvas");
    const clock = page.locator(".forest-clock > span").first();
    await map.scrollIntoViewIfNeeded();
    await expect.poll(async () => (await probe()).visible).toBe(true);
    await expect.poll(async () => (await probe()).paints).toBeGreaterThan(1);
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
    await expect.poll(async () => (await probe()).visible).toBe(false);
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowLeft");
    await expect(clock).toContainText("08:15");
    await expect(page.getByText("Progress saved on this device.")).toHaveCount(
      1,
    );
    await expectForestStill(page, 170, async () => {
      const hidden = await probe();
      expect(hidden.paints).toBe(hidden.hiddenPaints);
    });
    if (variant === "reduced-while-hidden") {
      await page.emulateMedia({ reducedMotion: "reduce" });
    }
    await map.scrollIntoViewIfNeeded();
    const result = variant === "reduced-while-hidden" ? [1, -1] : [0, 1];
    await expect
      .poll(async () => {
        const reveal = await probe();
        return [reveal.atObserver, reveal.atFrame];
      })
      .toEqual(result);
  });
}
