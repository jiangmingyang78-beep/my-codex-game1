import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { preview } from "../src/frontend/node_modules/vite/dist/node/index.js";
import { firstScreen, installRuntimeCounters } from "./lib/runtime-perf-browser.mjs";
import { inkReport, parseInkFlags } from "./lib/ink-perf-options.mjs";

const args = process.argv.slice(2);
const values = new Map(args.map((arg) => arg.split(/=(.*)/s).slice(0, 2)));
// Opt-in: pnpm check:runtime-perf --steady-ink4 --check --seed=42 [--uncapped]
// Read steady.ink4.valid before comparing results. Threshold counts are rAF intervals,
// not GPU times. A contaminated run emits the full report and exits nonzero.
// Add --trace-ink4 only for an independent local CDP window. Both flags accept
// true/false or 1/0. The ordinary report keeps its original resource breakdown.
const { steadyInk4, traceInk4 } = parseInkFlags(args);
const mobile = values.has("--mobile");
const seed = values.has("--seed") ? Number(values.get("--seed")) : null;
assert.ok(seed === null || Number.isInteger(seed), "Expected an integer --seed");
const root = fileURLToPath(new URL("../src/frontend", import.meta.url));
const traceErrors = steadyInk4 ? (await import("./lib/ink-trace.mjs")).traceErrorCounts() : null;
function failed(error, phase) {
  if (!traceErrors) throw error;
  // Page evaluation, Playwright and cleanup exceptions may include page content or URLs.
  console.error(`Ink IV diagnostic failed (${phase}); ${traceErrors.summary()}`);
  process.exitCode = 1;
}
let browser, server;
try {
  server = values.has("--url") ? null : await preview({
    root, logLevel: "silent", build: { outDir: values.get("--dist") ?? "dist" },
    preview: { host: "127.0.0.1", port: 0 },
  });
  const url = values.get("--url") ?? "http://127.0.0.1:" + server.httpServer.address().port;
  const launchArgs = values.has("--native-gpu") ? [] : [
    "--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--enable-webgl",
  ];
  if (values.has("--uncapped")) launchArgs.push("--disable-frame-rate-limit");
  browser = await chromium.launch({
    executablePath: values.get("--chrome") ?? process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    args: launchArgs,
  });
  const context = await browser.newContext({
    ...(traceInk4 && { serviceWorkers: "block" }),
    viewport: mobile ? { width: 390, height: 844 } : { width: 1024, height: 640 },
    reducedMotion: "no-preference",
    ...(mobile ? { deviceScaleFactor: 3, hasTouch: true, isMobile: true } : {}),
  });
  const page = await context.newPage();
  page.setDefaultTimeout(25000);
  const browserErrors = [];
  if (traceErrors) traceErrors.observe(page);
  else {
    page.on("pageerror", (error) => browserErrors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") browserErrors.push(message.text());
    });
  }
  const cdp = await context.newCDPSession(page);
  await cdp.send("Performance.enable");
  if (mobile) await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await cdp.send("Network.enable");
  await cdp.send("Network.setCacheDisabled", { cacheDisabled: true });
  if (seed !== null) {
    await page.addInitScript((initial) => {
      let state = initial >>> 0;
      Math.random = () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    }, seed);
  }
  await page.addInitScript(installRuntimeCounters);
  if (traceInk4) {
    await context.route("**/*", (route) => new URL(route.request().url()).origin === url
      ? route.continue() : route.abort());
  }
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "Emberwood: Last Torch" }).waitFor();
  const title = await page.evaluate(firstScreen, steadyInk4);
  await page.locator('[data-ocid="title.adventure_button"]').click();
  await page.getByRole("heading", { level: 2 }).first().waitFor();
  const adventureChooser = await page.evaluate(firstScreen, steadyInk4);

  const newGame = page.getByRole("button", { name: "New Game", exact: true });
  await newGame.focus();
  await page.keyboard.press("Enter");
  const hud = page.locator("[data-hud-ink]");
  await hud.getByText(/^0 ·/).waitFor();
  await page.waitForFunction(() => window.runtimePerf.counts().draws > 0);
  const renderer = await page.locator("[data-adventure-canvas] canvas").evaluate((canvas) => {
    const gl = canvas.getContext("webgl") ?? canvas.getContext("experimental-webgl");
    if (!gl) return null;
    const info = gl.getExtension("WEBGL_debug_renderer_info");
    return { name: gl.getParameter(info?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER),
      parallelShaderCompile: !!gl.getExtension("KHR_parallel_shader_compile") };
  });
  assert.ok(renderer, "A WebGL renderer is required for comparable draw counts.");
  await page.evaluate(() => window.runtimePerf.collect(20));
  const action = async (key, code) => {
    await page.evaluate((keyCode) => window.runtimePerf.arm(keyCode, 18), code);
    await page.keyboard.press(key);
    return page.evaluate(() => window.runtimePerf.pending);
  };
  const pressStage = async (stage) => {
    await page.waitForFunction(() => document.querySelector("[data-ink-shift-ready]")?.getAttribute("data-ink-shift-ready") === "true");
    const result = await action("c", "KeyC");
    await hud.getByText(new RegExp("^" + stage + " ·")).waitFor();
    return result;
  };
  const effects = {};
  if (values.has("--reshape-only")) {
    effects.reshape = await action("x", "KeyX");
    await hud.getByText(/Cooldown [1-9]/i).waitFor();
  } else {
    effects.stage1 = await pressStage(1);
    effects.stage2 = await pressStage(2);
    effects.stage3 = await pressStage(3);
    effects.stage4 = await pressStage(4);
    effects.invert = await action("r", "KeyR");
  }
  const uncapped = values.has("--uncapped");
  await page.evaluate((minMs) => window.runtimePerf.collect(40, minMs), uncapped ? 1200 : 0);
  if (steadyInk4) {
    // A long wall-clock wait doesn't guarantee that clamped game time has caught up.
    await page.evaluate(() => window.runtimePerf.watchInk4());
    await page.waitForFunction(() => window.runtimePerf.ink4Ready(), null, { timeout: 25_000 });
  }
  const metrics = async () => Object.fromEntries((await cdp.send("Performance.getMetrics"))
    .metrics.map(({ name, value }) => [name, value]));
  const before = await metrics();
  const steady = await page.evaluate((minMs) => window.runtimePerf.collect(120, minMs), uncapped ? 1800 : 0);
  const after = await metrics();
  steady.layoutCount = after.LayoutCount - before.LayoutCount;
  steady.layoutMs = (after.LayoutDuration - before.LayoutDuration) * 1000;
  const warmup = await page.evaluate(() => ({
    readyAtMs: performance.getEntriesByName("adventure-shaders-ready", "mark").at(-1)?.startTime ?? null,
    pixelDraws: window.runtimePerf.counts().warmDraws,
  }));
  let trace;
  if (traceInk4 && steady.ink4.valid) {
    const { collectInkTrace } = await import("./lib/ink-trace.mjs");
    trace = await collectInkTrace(browser, page);
  }
  if (traceErrors) traceErrors.check();
  else assert.deepEqual(browserErrors, []);
  const report = {
    browser: browser.version(), viewport: page.viewportSize(), renderer, uncapped, mobile, seed,
    title, adventureChooser, warmup, ...effects, steady, ...(trace && { traceInk4: trace }),
  };
  console.log(JSON.stringify(steadyInk4 ? inkReport(report) : report, null, 2));
  if (values.has("--check")) {
    assert.ok(adventureChooser.portraits.requests <= 1, "The chooser fetched an unselected hero");
    assert.ok(title.fonts.bytes < 90_000, "The cold title fetched more than the font budget");
    assert.notEqual(warmup.readyAtMs, null, "Game never completed shader prewarm");
    assert.ok(warmup.pixelDraws >= 7, "Expected the core programs to draw to the 1×1 target");
    for (const [name, result] of Object.entries(effects)) {
      assert.equal(result.links + result.compilations, 0, name + " compiled a shader on first use");
      assert.ok(result.inkDrawCalls > 0, name + " never drew the world ink pass");
    }
  }
  if (steadyInk4) assert.ok(steady.ink4.valid, "Invalid Ink IV steady window; see steady.ink4");
  if (traceInk4) assert.ok(trace?.valid, "Invalid Ink IV trace; see traceInk4");
} catch (error) {
  failed(error, "run");
} finally {
  try { await browser?.close(); }
  catch (error) { failed(error, "browser-close"); }
  finally {
    try { if (server) await new Promise((resolve) => server.httpServer.close(resolve)); }
    catch (error) { failed(error, "preview-close"); }
  }
}
