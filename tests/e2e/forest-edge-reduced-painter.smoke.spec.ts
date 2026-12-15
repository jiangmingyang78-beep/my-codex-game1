import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

function probeForestFrames(page: Page) {
  return page.addInitScript(() => {
    const probe = {
      count: 0,
      native: window.requestAnimationFrame.bind(window),
    };
    Reflect.set(window, "forestFrameProbe", probe);
    window.requestAnimationFrame = (callback) => {
      if (new Error().stack?.includes("/assets/forestEdge-")) probe.count++;
      return probe.native(callback);
    };
  });
}

function sampleFrames(page: Page) {
  return page.evaluate(async () => {
    const probe = Reflect.get(window, "forestFrameProbe");
    const start = probe.count;
    for (let i = 0; i < 24; i++)
      await new Promise<void>((resolve) => probe.native(() => resolve()));
    return probe.count - start;
  });
}

test("the still map stops requesting animation frames but still paints game state", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await probeForestFrames(page);
  await page.goto("/forest-edge.html");
  const map = page.locator(".forest-map canvas");
  await expect(map).toBeVisible();
  const pixels = () =>
    map.evaluate(async (node) => {
      const canvas = node as HTMLCanvasElement;
      const rgba = canvas
        .getContext("2d")!
        .getImageData(0, 0, canvas.width, canvas.height).data;
      const digest = await crypto.subtle.digest("SHA-256", rgba);
      return Array.from(new Uint8Array(digest)).join(",");
    });
  await expect
    .poll(() =>
      map.evaluate((node) => {
        const canvas = node as HTMLCanvasElement;
        return canvas.getContext("2d")!.getImageData(8, 8, 1, 1).data[3];
      }),
    )
    .toBe(255);
  const initial = await pixels();
  expect(await sampleFrames(page)).toBe(0);
  expect(await pixels()).toBe(initial);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  await expect.poll(() => sampleFrames(page)).toBeGreaterThan(0);
  await expect.poll(pixels).not.toBe(initial);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(pixels).toBe(initial);
  expect(await sampleFrames(page)).toBe(0);

  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText(/Day 1 · 08:05/)).toBeVisible();
  await expect.poll(pixels).not.toBe(initial);
  const moved = await pixels();
  expect(await sampleFrames(page)).toBe(0);
  expect(await pixels()).toBe(moved);
  await page.reload();
  await expect(page.getByText(/Day 1 · 08:05/)).toBeVisible();
  await expect.poll(pixels).toBe(moved);
});

test("Forest Edge stops animation while the map is offscreen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 420 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await probeForestFrames(page);
  await page.goto("/forest-edge.html");
  const map = page.locator(".forest-map canvas");
  await expect.poll(() => sampleFrames(page)).toBeGreaterThan(0);

  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await expect.poll(() => map.evaluate((node) => node.getBoundingClientRect().bottom))
    .toBeLessThanOrEqual(0);
  await expect.poll(() => sampleFrames(page), { timeout: 2500 }).toBe(0);

  await map.scrollIntoViewIfNeeded();
  await expect.poll(() => sampleFrames(page)).toBeGreaterThan(0);
});

test("Forest Edge uses the latest visibility record when opposite updates arrive together", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await probeForestFrames(page);
  await page.addInitScript(() => {
    class QueuedForestObserver {
      constructor(private readonly callback: IntersectionObserverCallback) {}
      observe(target: Element) {
        Reflect.set(window, "deliverForestVisibility", (states: boolean[]) => {
          const entries = states.map((isIntersecting, time) => ({
            time, target, isIntersecting,
          })) as IntersectionObserverEntry[];
          this.callback(entries, this as unknown as IntersectionObserver);
        });
      }
      disconnect() {}
    }
    Reflect.set(window, "IntersectionObserver", QueuedForestObserver);
  });
  await page.goto("/forest-edge.html");
  await expect.poll(() => sampleFrames(page)).toBeGreaterThan(0);
  const deliver = (states: boolean[]) => page.evaluate((events) => {
    Reflect.get(window, "deliverForestVisibility")(events);
  }, states);

  await deliver([true, false]);
  await expect.poll(() => sampleFrames(page), { timeout: 2500 }).toBe(0);
  await deliver([false, true]);
  await expect.poll(() => sampleFrames(page)).toBeGreaterThan(0);
  await deliver([false]);
  await expect.poll(() => sampleFrames(page)).toBe(0);
});