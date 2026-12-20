import { expect, test } from "./browser-fixture";

test("Forest Edge rebuilds prop depth only for a changed game snapshot", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.addInitScript(() => {
    // Keep the map and its offscreen layers on readback-friendly 2D surfaces.
    const prototype = HTMLCanvasElement.prototype;
    prototype.getContext = new Proxy(prototype.getContext, {
      apply(target, canvas, args) {
        if (args[0] === "2d") args[1] = { ...args[1], willReadFrequently: true };
        return Reflect.apply(target, canvas, args);
      },
    });
    const probe = {
      depthSorts: 0,
      frames: 0,
      timestamp: 0,
      advance: (_count: number) => {},
    };
    Reflect.set(window, "testForestDepth", probe);
    const sort = Array.prototype.sort;
    Array.prototype.sort = function (compare) {
      if (
        this.length >= 40 &&
        this.every(
          (entry) =>
            typeof entry?.run === "function" && Number.isFinite(entry.y),
        )
      )
        probe.depthSorts++;
      return sort.call(this, compare);
    };
    const frames = new Map<number, FrameRequestCallback>();
    let id = 0;
    const request = window.requestAnimationFrame.bind(window);
    const cancel = window.cancelAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback) => {
      if (!new Error().stack?.includes("/assets/forestEdge-"))
        return request(callback);
      frames.set(--id, callback);
      return id;
    };
    window.cancelAnimationFrame = (pending) => {
      if (pending < 0) frames.delete(pending);
      else cancel(pending);
    };
    probe.advance = (count) => {
      for (let i = 0; i < count; i++) {
        probe.timestamp += 125;
        const callbacks = [...frames.values()];
        frames.clear();
        for (const callback of callbacks) {
          callback(probe.timestamp);
          probe.frames++;
        }
      }
    };
  });
  await page.goto("/forest-edge.html");
  const map = page.locator(".forest-map canvas");
  await expect(map).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(() => Reflect.get(window, "testForestDepth").depthSorts),
    )
    .toBeGreaterThan(0);

  async function sample(count: number) {
    return map.evaluate(async (canvas: HTMLCanvasElement, count) => {
      const probe = Reflect.get(window, "testForestDepth");
      const start = { sorts: probe.depthSorts, frames: probe.frames };
      const g = canvas.getContext("2d")!;
      const digests: string[] = [];
      for (let i = 0; i < count; i++) {
        probe.advance(1);
        const pixels = g.getImageData(0, 0, canvas.width, canvas.height).data;
        const sha = await crypto.subtle.digest("SHA-256", pixels);
        digests.push(
          Array.from(new Uint8Array(sha), (n) =>
            n.toString(16).padStart(2, "0"),
          ).join(""),
        );
      }
      return {
        sorts: probe.depthSorts - start.sorts,
        frames: probe.frames - start.frames,
        digests,
      };
    }, count);
  }

  const still = await sample(24);
  const sortCount = () =>
    page.evaluate(() => Reflect.get(window, "testForestDepth").depthSorts);
  const afterStill = await sortCount();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText(/Day 1 .* 08:05/)).toBeVisible();
  const moved = await sample(4);
  console.log(
    "forest-depth-digests",
    JSON.stringify([still.digests, moved.digests]),
  );
  expect(still.frames).toBe(24);
  expect(moved.frames).toBe(4);
  expect(new Set(still.digests).size).toBeGreaterThan(1);
  expect(moved.digests[0]).not.toBe(still.digests.at(-1));
  expect(still.sorts).toBe(0);
  expect(moved.sorts).toBe(0);
  expect(await sortCount()).toBe(afterStill + 1);
});
