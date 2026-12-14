import { PNG } from "pngjs";
import { expect, test } from "./browser-fixture";
import { installRuntimeProbe } from "./runtime-probe";

test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });

test("Runtime recovery: real WebGL loss, overlapping background reasons, audio and Canvas", async ({ page }) => {
  await page.addInitScript(installRuntimeProbe);
  await page.goto("/");
  await page.locator('[data-ocid="title.adventure_button"]').tap();
  await page.locator('[data-ocid="title.new_game_button"]').tap();
  const canvas = page.locator("canvas[data-test-webgl=ready]");
  await expect(canvas).toBeVisible();
  await page.getByRole("button", { name: "Attack", exact: true }).tap();
  await page.evaluate(() => { window.runtimeProbe.canvas = document.querySelector("canvas[data-test-webgl=ready]"); });
  await page.waitForFunction(() => window.runtimeProbe.gl !== null);
  // Exercise the real driver extension; the renderer must reconstruct its resources.
  expect(await page.evaluate(() => {
    const extension = window.runtimeProbe.gl?.getExtension("WEBGL_lose_context");
    if (!extension) return false;
    const canvas = window.runtimeProbe.canvas!;
    canvas.addEventListener("webglcontextlost", (event) => {
      canvas.dataset.lossPrevented = String(event.defaultPrevented);
      setTimeout(() => extension.restoreContext(), 200);
    }, { once: true });
    extension.loseContext();
    return true;
  })).toBe(true);
  await expect(canvas).toHaveAttribute("data-loss-prevented", "true");
  await page.waitForFunction(() => !window.runtimeProbe.gl!.isContextLost());
  await page.evaluate(() => window.runtimeProbe.reset());
  await page.waitForFunction(() => window.runtimeProbe.frames > 2);

  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
    window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true }));
  });
  await page.waitForFunction(() => window.runtimeProbe.audio.every((ctx) => ctx.state !== "running"));
  await page.evaluate(() => window.runtimeProbe.reset());
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => window.runtimeProbe.frames)).toBe(0);
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: false });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.waitForTimeout(100);
  expect(await page.evaluate(() => window.runtimeProbe.frames)).toBe(0); // pagehide still owns suspension
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  await page.getByRole("button", { name: "Resume", exact: true }).tap();
  await page.waitForFunction(() => window.runtimeProbe.frames > 2);
  await page.waitForFunction(() => window.runtimeProbe.audio.length === 1 && window.runtimeProbe.audio.every((ctx) => ctx.state === "running"));
  expect(await page.evaluate(() => typeof window.__EMBERWOOD_TEST__)).toBe("undefined");

  const pixels = PNG.sync.read(await canvas.screenshot()).data;
  const colors = new Set<number>();
  for (let i = 0; i < pixels.length; i += 4) colors.add((pixels[i] << 16) | (pixels[i+1] << 8) | pixels[i+2]);
  expect(colors.size).toBeGreaterThan(20);
  await page.goto("/survival.html");
  await page.locator("#openWorld").tap();
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").tap();
  await expect(page.locator("#worldSeed")).toContainText("42");
  await page.evaluate(() => { window.runtimeProbe.canvas = document.querySelector("#game"); });
  await page.waitForFunction(() => window.runtimeProbe.frames > 2);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pagehide", { persisted: true })));
  await page.waitForFunction(() => window.runtimeProbe.audio.every((ctx) => ctx.state !== "running"));
  await page.evaluate(() => window.runtimeProbe.reset());
  await page.waitForTimeout(150);
  expect(await page.evaluate(() => window.runtimeProbe.frames)).toBe(0);
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  await page.waitForFunction(() => window.runtimeProbe.frames > 2);
  await page.locator("#game").tap();
  await page.waitForFunction(() => window.runtimeProbe.audio.length > 0 && window.runtimeProbe.audio.every((ctx) => ctx.state === "running"));

  // A separate navigation forces the WebGL-unavailable branch without production hooks.
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = new Proxy(original, {
      apply(target, canvas, args) {
        return /webgl/.test(args[0]) ? null : Reflect.apply(target, canvas, args);
      },
    });
  });
  await page.goto("/");
  await page.locator('[data-ocid="title.adventure_button"]').tap();
  await page.getByRole("button", { name: "Continue Game", exact: true }).tap();
  await expect(page.getByRole("button", { name: "Attack", exact: true })).toBeVisible();
  await page.evaluate(() => { window.runtimeProbe.canvas = document.querySelector("main canvas"); });
  await page.waitForFunction(() => window.runtimeProbe.frames > 2);
  expect(await page.locator("main canvas").getAttribute("data-test-webgl")).toBeNull();
});
