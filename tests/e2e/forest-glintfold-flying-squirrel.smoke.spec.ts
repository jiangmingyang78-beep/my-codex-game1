import { expect, test } from "./browser-fixture";

const slot = "emberwood:forest-edge:v1";
test("A Glintfold Flying Squirrel glides downhill between two actual Forest Edge pines", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.install();
  await page.addInitScript(() => {
    const probe = {
      eye: null as number[] | null,
      advance: () => 0,
      pending: () => 0,
    };
    const frames = new Map<number, FrameRequestCallback>();
    const request = window.requestAnimationFrame.bind(window);
    const cancel = window.cancelAnimationFrame.bind(window);
    let id = 0;
    let stamp = 0;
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
    probe.pending = () => frames.size;
    probe.advance = () => {
      stamp += 250;
      const callbacks = [...frames.values()];
      frames.clear();
      for (const callback of callbacks) callback(stamp);
      return callbacks.length;
    };
    Reflect.set(window, "testSquirrelEye", probe);
    const draw = CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage = new Proxy(draw, {
      apply(target, ctx: CanvasRenderingContext2D, args: unknown[]) {
        const [source] = args;
        if (
          ctx.canvas.parentElement?.classList.contains("forest-map") &&
          source instanceof HTMLCanvasElement &&
          source.width === ctx.canvas.width &&
          source.height === ctx.canvas.height
        )
          probe.eye = null;
        return Reflect.apply(target, ctx, args);
      },
    });
    const rect = CanvasRenderingContext2D.prototype.fillRect;
    CanvasRenderingContext2D.prototype.fillRect = function (x, y, w, h) {
      if (
        this.canvas.parentElement?.classList.contains("forest-map") &&
        this.fillStyle === "#dfc382" &&
        x >= 400 &&
        x <= 440 &&
        y >= 64 &&
        y <= 108 &&
        w === 1 &&
        h === 1
      )
        probe.eye = [x, y];
      return rect.call(this, x, y, w, h);
    };
  });
  const map = page.locator(".forest-map canvas");
  await page.goto("/forest-edge.html");
  await expect(map).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByText("Progress saved on this device.")).toBeVisible();
  await page.goto("/env.json");
  await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key)!);
    state.minute = 1079;
    state.player = { x: 7, y: 16 };
    localStorage.setItem(key, JSON.stringify(state));
  }, slot);
  await page.goto("/forest-edge.html");
  await expect(map).toBeVisible();
  await page.keyboard.press("ArrowLeft");
  const eye = () =>
    page.evaluate(() => Reflect.get(window, "testSquirrelEye").eye);
  await expect(page.getByText(/Day 1 .* 18:04/)).toBeVisible();
  expect(await eye()).toBeNull();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByText(/Day 1 .* 18:09/)).toBeVisible();
  await expect.poll(eye).toEqual([438, 69]);
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 100));
  const save = await page.evaluate((key) => localStorage.getItem(key), slot);
  const animate = () =>
    page.evaluate(() => Reflect.get(window, "testSquirrelEye").advance());
  for (let i = 0; i < 4; i++) await animate();
  expect(await eye()).toEqual([438, 69]);

  await page.emulateMedia({ reducedMotion: "no-preference" });
  const poses = new Set<string>();
  await expect
    .poll(() =>
      page.evaluate(() => Reflect.get(window, "testSquirrelEye").pending()),
    )
    .toBeGreaterThan(0);
  let rendered = 0;
  for (let i = 0; i < 40; i++) {
    rendered += await animate();
    const seen = await eye();
    if (seen) poses.add(seen.join(","));
  }
  expect(rendered).toBeGreaterThanOrEqual(36);
  expect(poses.has("438,69")).toBe(true);
  expect(poses.has("433,73")).toBe(true);
  expect(poses.has("406,101")).toBe(true);
  expect(await page.evaluate((key) => localStorage.getItem(key), slot)).toBe(
    save,
  );

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/env.json");
  await page.evaluate((key) => {
    const state = JSON.parse(localStorage.getItem(key)!);
    state.player = { x: 26, y: 5 };
    localStorage.setItem(key, JSON.stringify(state));
  }, slot);
  await page.goto("/forest-edge.html");
  await expect(map).toBeVisible();
  expect(await eye()).toBeNull();
});
