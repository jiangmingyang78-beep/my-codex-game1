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
  await page.evaluate((selector) => {
    window.runtimeProbe.canvas = document.querySelector(selector);
    window.runtimeProbe.reset();
  }, selector);
  const before = await memory(cdp);
  const started = await page.evaluate(() => performance.now());
  await page.waitForTimeout(1200);
  const frames = await page.evaluate(() => ({ frames: window.runtimeProbe.frames, end: performance.now() }));
  const averageFps = frames.frames * 1000 / (frames.end - started);
  expect(averageFps).toBeGreaterThan(0);
  return { averageFps, renderedFrames: frames.frames, sampleMs: frames.end - started, before, after: await memory(cdp) };
}

test("Production mobile: touch startup, 4x CPU, drawn FPS and memory", async ({ page }, info) => {
  const started = performance.now();
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await cdp.send("Performance.enable");
  await page.addInitScript(installRuntimeProbe);
  await page.goto("/");
  await page.locator('[data-ocid="title.adventure_button"]').tap();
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

  await page.goto("/survival.html");
  await page.locator("#openWorld").tap();
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").tap();
  await expect(page.locator("#worldSeed")).toContainText("42");
  const survival = await sample(page, cdp, "#game");

  const report = { cpuThrottle: 4, deviceDpr: 3, viewport: "390x844", renderer: "Chromium SwiftShader + Canvas2D", adventure, survival, testElapsedMs: performance.now() - started };
  mkdirSync(".cache/mobile-smoke", { recursive: true });
  writeFileSync(".cache/mobile-smoke/metrics.json", JSON.stringify(report, null, 2) + "\n");
  console.log(JSON.stringify(report));
  await info.attach("mobile-runtime-metrics", { body: JSON.stringify(report, null, 2), contentType: "application/json" });
});
