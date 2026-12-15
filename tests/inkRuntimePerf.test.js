import assert from "node:assert/strict";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { installRuntimeCounters } from "../scripts/lib/runtime-perf-browser.mjs";

// Exercise the same serialized init script used by Playwright in an isolated realm.
function harness() {
  class GL {
    shaderSource() {}
    attachShader() {}
    useProgram() {}
    drawArrays() {}
  }
  const marks = [];
  const cleared = [];
  let tick;
  let time = 10;
  const heading = { textContent: "4 · Ink" };
  const window = { addEventListener() {} };
  runInNewContext(`(${installRuntimeCounters.toString()})()`, {
    window, WebGLRenderingContext: GL,
    performance: {
      setResourceTimingBufferSize() {},
      now: () => time + 5,
      mark: (name) => marks.push(name),
      clearMarks: (name) => cleared.push(name),
    },
    document: { querySelector: () => heading },
    requestAnimationFrame: (fn) => { tick = fn; },
  });
  tick(time);
  const gl = new GL();
  function program(prefix) {
    const shader = {};
    const linked = {};
    gl.shaderSource(shader, prefix + "uPaperTex uStages #ifdef INK_CINEMATIC");
    gl.attachShader(linked, shader);
    return linked;
  }
  const steady = program("");
  const cinematic = program("#define INK_CINEMATIC 1\n");
  function draw(ms = 17, kind = steady) {
    if (kind) {
      gl.useProgram(kind);
      gl.drawArrays();
    }
    time += ms;
    tick(time);
  }
  return { perf: window.runtimePerf, heading, draw, cinematic, marks, cleared };
}

test("Ink IV waits for four consecutive steady draws at the right stage", () => {
  const { perf, heading, draw, cinematic } = harness();
  perf.watchInk4();
  heading.textContent = "3 · Ink";
  for (let i = 0; i < 5; i++) draw();
  assert.equal(perf.ink4Ready(), false);
  heading.textContent = "4 · Ink";
  for (const interruption of [cinematic, null]) {
    for (let i = 0; i < 3; i++) draw();
    assert.equal(perf.ink4Ready(), false);
    draw(17, interruption);
  }
  for (let i = 0; i < 4; i++) draw();
  assert.equal(perf.ink4Ready(), true);
});

test("Ink IV keeps long and skipped frames even when P95 looks good", async () => {
  const { perf, draw } = harness();
  perf.watchInk4();
  for (let i = 0; i < 4; i++) draw();
  const pending = perf.collect(120, 1800);
  for (let i = 0; i < 6; i++) draw(300, null);
  for (let i = 0; i < 114; i++) draw();
  const report = await pending;
  assert.equal(report.ink4.valid, true);
  assert.equal(report.ink4.noInkDrawFrames, 6);
  assert.equal(report.frames, 120);
  assert.equal(report.p95Ms, 17);
  assert.equal(report.maxMs, 300);
  assert.equal(report.ink4.over100Ms, 6);
  assert.equal(report.ink4.over250Ms, 6);
});

test("Ink IV marks contaminated windows without dropping their measurements", async () => {
  for (const cause of ["cinematic", "stage", "empty", "notReady"]) {
    const { perf, heading, draw, cinematic } = harness();
    perf.watchInk4();
    if (cause !== "notReady") for (let i = 0; i < 4; i++) draw();
    const pending = perf.collect(2);
    if (cause === "stage") heading.textContent = "0 · Color";
    draw(100, cause === "cinematic" ? cinematic : cause === "empty" ? null : undefined);
    heading.textContent = "4 · Ink";
    draw(250, cause === "empty" ? null : undefined);
    const report = await pending;
    assert.equal(report.ink4.valid, false, cause);
    assert.equal(report.ink4.over100Ms, 1);
    assert.equal(report.ink4.over250Ms, 0);
    assert.equal(report.frames, 2);
  }
});

test("ordinary and reshape-only collection do not require the Ink IV HUD", async () => {
  const { perf, draw } = harness();
  const pending = perf.collect(1, 30);
  draw(17, null);
  draw(17, null);
  const report = await pending;
  assert.equal(report.frames, 2);
  assert.equal("ink4" in report, false);
});

test("Ink IV tracing starts at the next callback, keeps no-draw frames and clears its own marks", async () => {
  const { perf, draw, marks, cleared } = harness();
  perf.watchInk4();
  assert.throws(() => perf.traceInk4(), /not ready/);
  for (let i = 0; i < 4; i++) draw();
  const trace = perf.traceInk4();
  assert.throws(() => perf.traceInk4(), /not ready/);
  draw(500); // mark 0, not a 500 ms sample
  for (let i = 0; i < 120; i++) i === 0 ? draw(301, null) : draw();
  const anchors = await trace;
  assert.equal(anchors.length, 121);
  assert.equal(anchors[1].raf - anchors[0].raf, 301);
  assert.equal(anchors[1].ink, 0);
  assert.equal(anchors[0].callback - anchors[0].raf, 5);
  assert.deepEqual(marks, Array.from({ length: 121 }, (_, i) => "ember-ink4:" + i));
  assert.deepEqual(cleared, marks);
});

test("Ink IV tracing never retries an invalid first mark", async () => {
  const { perf, draw, marks } = harness();
  perf.watchInk4();
  for (let i = 0; i < 4; i++) draw();
  const trace = perf.traceInk4();
  draw(17, null);
  for (let i = 0; i < 6; i++) draw();
  assert.equal((await trace)[0].ready, false);
  assert.deepEqual(marks, ["ember-ink4:0"]);
});
