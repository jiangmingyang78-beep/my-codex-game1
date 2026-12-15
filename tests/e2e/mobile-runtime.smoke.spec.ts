import { launchAdventure } from "./launch";
import { mkdirSync, writeFileSync } from "node:fs";
import type { CDPSession, Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";
import { installRuntimeProbe } from "./runtime-probe";

test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });

async function memory(cdp: CDPSession) {
  const { metrics } = await cdp.send("Performance.getMetrics");
  const value = (name: string) => metrics.find((metric) => metric.name === name)!.value;
  return {
    jsHeapUsedBytes: value("JSHeapUsedSize"),
    jsHeapTotalBytes: value("JSHeapTotalSize"),
    ...await cdp.send("Memory.getDOMCounters"),
  };
}

async function sample(page: Page, cdp: CDPSession, selector: string) {
  const before = await memory(cdp);
  const started = await page.evaluate((selector) => {
    window.runtimeProbe.canvas = document.querySelector(selector);
    window.runtimeProbe.reset();
    return performance.now();
  }, selector);
  await page.waitForTimeout(1200);
  const { frames, end, intervals } = await page.evaluate(() => ({
    frames: window.runtimeProbe.frames,
    intervals: window.runtimeProbe.intervals,
    end: performance.now(),
  }));
  const averageFps = frames * 1000 / (end - started);
  expect(averageFps).toBeGreaterThan(0);
  const ordered = intervals.sort((a, b) => a - b);
  const frameP95Ms = ordered[Math.ceil(ordered.length * 0.95) - 1] ?? null;
  return {
    averageFps, renderedFrames: frames, sampleMs: end - started,
    frameIntervals: ordered.length, frameP95Ms, maxFrameMs: ordered.at(-1) ?? null,
    before, after: await memory(cdp),
  };
}

async function drawWithTouch(page: Page, cdp: CDPSession, canvasSelector: string) {
  const brush = page.getByRole("button", { name: "Draw ink spell" });
  await expect(brush).toBeVisible();
  const button = await brush.boundingBox();
  const canvas = await page.locator(canvasSelector).boundingBox();
  if (!button || !canvas) throw new Error("Missing mobile ink input surface");
  const hint = page.locator(".ink-gesture-hint");
  await cdp.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: button.x + button.width / 2, y: button.y + button.height / 2 }],
  });
  await expect(hint).toBeVisible({ timeout: 1800 });
  const y = Math.min(815, canvas.y + canvas.height * 0.55);
  for (const x of [canvas.x + canvas.width * 0.28, canvas.x + canvas.width * 0.55]) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y }] });
  }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(hint).toBeHidden();
}

test("Production mobile: touch startup, 4x CPU, drawn FPS and memory", async ({ page }, info) => {
  const started = performance.now();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await cdp.send("Performance.enable");
  await page.addInitScript(installRuntimeProbe);
  await page.addInitScript(() => {
    let seed = 1011;
    Math.random = () =>
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  });
  await page.goto("/");
  await launchAdventure(page);
  await page.locator('[data-ocid="title.new_game_button"]').tap();
  const canvas = page.locator("canvas[data-test-webgl=ready]");
  await expect(canvas).toBeVisible();
  await expect(page.getByRole("button", { name: "Attack", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Attack", exact: true }).tap();
  expect(await canvas.evaluate((canvas) => {
    const style = getComputedStyle(canvas);
    return { bounded: canvas.width <= innerWidth * 1.5, pixelated: style.imageRendering, touch: style.touchAction, select: style.userSelect };
  })).toEqual({ bounded: true, pixelated: "pixelated", touch: "none", select: "none" });
  expect(await page.locator("main").evaluate((el) => Math.abs(el.clientHeight - innerHeight))).toBeLessThanOrEqual(1);
  const adventure = await sample(page, cdp, "canvas[data-test-webgl=ready]");
  await drawWithTouch(page, cdp, "canvas[data-test-webgl=ready]");

  await page.goto("/survival.html");
  // In portrait the World button can straddle the bottom edge beside the touch pad.
  await expect(page.locator("#worldSeed")).toHaveText(/\S/);
  const worldButton = page.locator("#openWorld");
  await worldButton.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(worldButton).toBeInViewport({ ratio: 1 });
  await expect(worldButton).toBeEnabled();
  // Locator.tap scrolls a second time on this layout. Tap the visible center once.
  const point = await worldButton.evaluate((el) => {
    const rect = el.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    if (document.elementFromPoint(x, y) !== el) throw new Error("World button is obscured");
    // Touch coordinates are relative to the visual viewport, unlike DOM rects.
    return { x: x - (visualViewport?.offsetLeft ?? 0), y: y - (visualViewport?.offsetTop ?? 0) };
  });
  await page.touchscreen.tap(point.x, point.y);
  await expect(page.locator("#worldDialog")).toBeVisible();
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").tap();
  await expect(page.locator("#worldSeed")).toContainText("42");
  await page.evaluate(() => scrollTo({ left: 0, top: 0, behavior: "instant" }));
  const survival = await sample(page, cdp, "#game");
  await drawWithTouch(page, cdp, "#game");

  const report = { cpuThrottle: 4, deviceDpr: 3, viewport: "390x844", renderer: "Chromium SwiftShader + Canvas2D", adventure, survival, testElapsedMs: performance.now() - started };
  mkdirSync(".cache/mobile-smoke", { recursive: true });
  writeFileSync(".cache/mobile-smoke/metrics.json", JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report));
  await info.attach("mobile-runtime-metrics", { body: JSON.stringify(report, null, 2), contentType: "application/json" });
});
