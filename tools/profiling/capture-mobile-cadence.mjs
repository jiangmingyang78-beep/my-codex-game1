import { once } from "node:events";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium, devices } from "@playwright/test";

const target = process.env.ANDROID_CDP_URL;
const url = process.env.E2E_BASE_URL ?? "http://127.0.0.1:4185";
const output = resolve(process.argv[2] ?? ".cache/survival-mobile");
const route = ["d", "s", "a", "w"];
const segmentMs = 5000;
const browser = target
  ? await chromium.connectOverCDP(target)
  : await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH });
const context = target ? browser.contexts()[0] : await browser.newContext(devices["Pixel 7"]);
const page = await context.newPage();
const trace = [];
try {
  await page.goto(`${url}/survival.html`);
  await page.locator("#openWorld").click();
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").click();
  await page.locator("#worldSeed").getByText("42").waitFor();
  await page.waitForTimeout(1300);
  const cdp = await context.newCDPSession(page);
  const browserVersion = await cdp.send("Browser.getVersion");
  cdp.on("Tracing.dataCollected", ({ value }) => trace.push(...value));
  const complete = once(cdp, "Tracing.tracingComplete");
  await cdp.send("Tracing.start", {
    categories: "toplevel,blink.user_timing,devtools.timeline,disabled-by-default-devtools.timeline.frame,cc,gpu",
    transferMode: "ReportEvents",
  });
  const schedule = async () => {
    for (const key of route) {
      await page.keyboard.down(key);
      await page.waitForTimeout(segmentMs);
      await page.keyboard.up(key);
    }
  };
  await page.evaluate(() => {
    const stats = { frames: [], stop: false };
    globalThis.emberwoodMobileProfile = stats;
    performance.mark("EW.mobile.start");
    const sample = (ts) => {
      if (stats.stop) return;
      stats.frames.push(ts);
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
  await schedule();
  const metadata = await page.evaluate(() => {
    const stats = globalThis.emberwoodMobileProfile;
    stats.stop = true;
    performance.mark("EW.mobile.end");
    return {
      canvas: [document.getElementById("game").width, document.getElementById("game").height],
      viewport: [innerWidth, innerHeight],
      dpr: devicePixelRatio,
      userAgent: navigator.userAgent,
      timestampsMs: stats.frames,
    };
  });
  await cdp.send("Tracing.end");
  await complete;
  const gaps = metadata.timestampsMs.slice(1)
    .map((ts, index) => ts - metadata.timestampsMs[index]).sort((a, b) => a - b);
  const percentile = (p) => gaps[Math.ceil(gaps.length * p) - 1] ?? null;
  const summary = {
    target: target ? "android-cdp" : "desktop-chromium-mobile-emulation",
    seed: 42, route, segmentMs, viewport: metadata.viewport, dpr: metadata.dpr,
    canvas: metadata.canvas, browser: browserVersion.product, userAgent: metadata.userAgent,
    sampleCount: gaps.length, p50Ms: percentile(.5), p95Ms: percentile(.95),
    p99Ms: percentile(.99), maxMs: gaps.at(-1), intervalsAbove35Ms: gaps.filter((ms) => ms > 35).length,
    frames: countPresentations(trace),
  };
  await mkdir(output, { recursive: true });
  await writeFile(resolve(output, "Survival-mobile-trace.json"), JSON.stringify({ traceEvents: trace, metadata: summary }));
  await writeFile(resolve(output, "Survival-mobile-timestamps.json"), JSON.stringify(metadata.timestampsMs));
  await writeFile(resolve(output, "Survival-mobile-summary.json"), JSON.stringify(summary, null, 2));
  process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
} finally {
  await page.close();
  await browser.close();
}

function countPresentations(events) {
  const start = events.find((event) => event.name === "EW.mobile.start");
  const end = events.find((event) => event.name === "EW.mobile.end");
  if (!start || !end) return null;
  const reporters = events.filter((event) =>
    event.pid === start.pid && event.ts >= start.ts && event.ts < end.ts &&
    event.name === "PipelineReporter" && event.args?.frame_reporter?.state,
  ).map((event) => event.args.frame_reporter);
  const frames = new Map();
  const score = (state) => state === "STATE_PRESENTED_ALL" ? 3 :
    state.startsWith("STATE_PRESENTED_PARTIAL") ? 2 : state === "STATE_DROPPED" ? 1 : 0;
  for (const reporter of reporters) {
    const key = [reporter.layer_tree_host_id, reporter.frame_source, reporter.frame_sequence].join("/");
    if (!frames.has(key) || score(reporter.state) > score(frames.get(key))) frames.set(key, reporter.state);
  }
  const values = [...frames.values()];
  if (!values.length) return null;
  return {
    full: values.filter((state) => score(state) === 3).length,
    partial: values.filter((state) => score(state) === 2).length,
    dropped: values.filter((state) => score(state) === 1).length,
    other: values.filter((state) => score(state) === 0).length,
  };
}
