import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import { startLab } from "./serve.mjs";
import { latched, protectedAt, Tracks, W, H, lights, world } from "./field.js";

const out = resolve(".cache/pixel-lab");
await mkdir(out, { recursive: true });
function checkLogic() {
  assert.deepEqual(
    [0.24, 0.25, 0.16, 0.08].map((v, i) => latched(i >= 2, v)),
    [false, true, true, false],
  );
  assert.ok(protectedAt(98) && !protectedAt(97));
  const f = lights();
  f.solve(true, 2);
  assert.equal(f.pixels[4 * (87 * world + 179)], 0);
  f.solve(false, 2);
  assert.ok(f.pixels[4 * (87 * world + 179)] > 0);
  for (const n of [1, 32, 64]) {
    assert.equal(f.solve(true, n), 0);
    assert.ok(f.solve(false, n) > 0.5);
  }
  const tracks = new Tracks();
  const data = new Uint8Array(W * H);
  tracks.step(272, 132, 0, true);
  tracks.step(411, 89, 0, true);
  tracks.paint(4, 160, false, data);
  assert.ok(data[89 * W + 251] > 0);
  assert.equal(data[132 * W + 112], 0);
  tracks.paint(10, 0, true, data);
  assert.equal(data[132 * W + 272], 113);
  assert.equal(tracks.marks.size, 2);
  tracks.paint(18, 0, true, data);
  assert.equal(tracks.marks.size, 0);
}
checkLogic();
const { server, url } = await startLab(5194);
let browser;
try {
  const hardware = process.argv.includes("--native");
  browser = await chromium.launch({
    args: hardware ? [] : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1060 }, deviceScaleFactor: 1 });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text());
  });
  async function open(suffix = "") {
    await page.goto(url + suffix);
    await page.waitForFunction(() => window.pixelLab?.intervals.length >= 4, null, { timeout: 60000 });
  }
  await open();
  const report = {
    browser: browser.version(),
    device: await page.locator("#device").innerText(),
    frames: [],
    solves: [],
  };
  console.log(report.device);
  await page.screenshot({ path: resolve(out, "live.png"), fullPage: true });
  const set = (options) =>
    page.evaluate((values) => {
      for (const [id, value] of Object.entries(values)) {
        const el = document.getElementById(id);
        if (el.type === "checkbox") el.checked = value;
        else if (el.tagName === "SELECT") el.selectedIndex = value;
        else el.value = String(value);
        el.dispatchEvent(new Event("input"));
        el.dispatchEvent(new Event("change"));
      }
    }, options);
  function summary(values) {
    assert.ok(values.length > 0 && values.every(Number.isFinite));
    const a = [...values].sort((a, b) => a - b);
    return { n: a.length, p50: a[Math.ceil(0.5 * a.length) - 1], p95: a[Math.ceil(0.95 * a.length) - 1] };
  }
  for (const solver of [0, 1]) {
    for (const count of [1, 32, 64]) {
      const values = await page.evaluate(([s, n]) => window.pixelLab.benchmark(s === 0, n), [solver, count]);
      report.solves.push({ solver, count, ...summary(values) });
    }
  }
  for (const [solver, count, format, feedback, rebuild = false] of [
    [0, 32, 0, true],
    [1, 32, 0, true],
    [0, 64, 0, true],
    [0, 32, 1, true],
    [0, 32, 0, false],
    [0, 64, 0, true, true],
    [1, 64, 0, true, true],
  ]) {
    await set({ solver, count, format, feedback, rebuild });
    await page.evaluate(() => {
      window.pixelLab.intervals.length = 0;
    });
    await page.waitForFunction(() => window.pixelLab.intervals.length >= 80, null, { timeout: 90000 });
    const sample = await page.evaluate(() => {
      const { stats, intervals } = window.pixelLab;
      return {
        draws: stats.draws,
        format: stats.format,
        probe: stats.probe,
        values: intervals.slice(20, 80),
      };
    });
    assert.equal(sample.draws, feedback ? 3 : 2);
    assert.equal(sample.probe === 0, solver === 0);
    if (format) assert.equal(sample.format, "RGBA8");
    report.frames.push({
      solver,
      count,
      feedback,
      rebuild,
      format: sample.format,
      draws: sample.draws,
      probe: sample.probe,
      ...summary(sample.values),
    });
    console.log(report.frames.at(-1));
  }
  await set({ feedback: true, format: 0, rebuild: false });
  await page.evaluate(() => window.pixelLab.manual(true));
  async function shot(name, values, steps = 1) {
    await set(values);
    const state = await page.evaluate((n) => {
      const lab = window.pixelLab;
      lab.restart();
      lab.advance(0);
      for (let i = 0; i < n; i++) lab.advance(n === 30 ? 0.1 : 1 / 60);
      return { ...lab.stats, tail: lab.gpu.sample(108, 104), error: lab.gpu.error() };
    }, steps);
    assert.equal(state.error, 0);
    await page.screenshot({ path: resolve(out, `${name}.png`), fullPage: true });
    return state;
  }
  const flood = await shot("flood", { solver: 0, pan: 0, count: 32 });
  await shot("point", { solver: 1 });
  await shot("linear", { solver: 0, blend: 1 });
  await shot("smooth", { blend: 0, bands: 2 });
  for (const mode of [0, 1, 2, 3]) await shot(`cover-${mode}`, { mode, bands: 0 });
  const cover = await page.evaluate(() => {
    const lab = window.pixelLab;
    const gl = document.getElementById("view").getContext("webgl2");
    const read = (y, h) => {
      const pixels = new Uint8Array(320 * h * 4);
      gl.readPixels(0, 180 - y - h, 320, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      return pixels.reduce((a, b) => Math.imul(a ^ b, 16777619), 1);
    };
    const result = [];
    for (let i = 0; i < 4; i++) {
      document.getElementById("mode").selectedIndex = i;
      lab.advance(0);
      result.push([read(70, 28), read(98, 9)]);
    }
    return result;
  });
  assert.equal(new Set(cover.map((pair) => pair[0])).size, 4);
  assert.equal(new Set(cover.map((pair) => pair[1])).size, 1);
  await shot("blue-overlay", { time: 75, grade: 1, ice: false });
  await shot("oklab", { grade: 0 });
  await shot("blue-hour", { time: 50 });
  await shot("no-reflection", { reflect: false });
  await set({ reflect: true, ice: true, time: 43 });
  report.ring = await page.evaluate(() => {
    const lab = window.pixelLab;
    lab.restart();
    lab.advance(0);
    const values = [];
    for (const pan of [0, 80, 160, 0]) {
      document.getElementById("pan").value = String(pan);
      lab.advance(0);
      values.push(lab.gpu.sample(pan === 160 ? 428 : 108, 104));
    }
    return values;
  });
  assert.deepEqual(report.ring, [1, 1, 0, 0]);
  const fine = await shot("decay-auto", { format: 0, lens: true }, 30);
  const coarse = await shot("decay-8", { format: 1 }, 30);
  report.decay = { automatic: fine.tail, byte: coarse.tail };
  if (flood.format === "RGBA16F") assert.ok(fine.tail > 0);
  assert.equal(coarse.tail, 0);
  await set({ lit: false, feedback: false, cover: false, shore: false, ice: false, snow: false });
  const off = await page.evaluate(() => window.pixelLab.advance(0.016));
  assert.equal(off.draws, 2);
  assert.equal(off.active, 0);
  await open("?noFloat");
  assert.equal(await page.evaluate(() => window.pixelLab.stats.format), "RGBA8");
  assert.deepEqual(errors, []);
  console.log(report.solves, report.ring, report.decay);
  await writeFile(resolve(out, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
} finally {
  await browser?.close();
  await server.close();
}
