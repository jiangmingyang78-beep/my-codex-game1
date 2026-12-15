import assert from "node:assert/strict";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { inkReport, parseInkFlags } from "../scripts/lib/ink-perf-options.mjs";
import { firstScreen } from "../scripts/lib/runtime-perf-browser.mjs";

test("diagnostics default off and honor explicit false in either syntax", () => {
  const off = { steadyInk4: false, traceInk4: false };
  assert.deepEqual(parseInkFlags([]), off);
  for (const value of ["false", "0"]) {
    assert.deepEqual(parseInkFlags(["--steady-ink4=" + value, "--trace-ink4", value]), off);
    assert.deepEqual(parseInkFlags(["--steady-ink4", "--trace-ink4=" + value, "--url=local"]),
      { steadyInk4: true, traceInk4: false });
  }
  for (const value of ["true", "1"]) {
    assert.deepEqual(parseInkFlags(["--trace-ink4=" + value, "--steady-ink4", value]),
      { steadyInk4: true, traceInk4: true });
  }
  assert.deepEqual(parseInkFlags(["--steady-ink4", "--trace-ink4"]), { steadyInk4: true, traceInk4: true });
});

test("ambiguous inputs and remote tracing fail before launch without echoing arguments", () => {
  for (const args of [
    ["--trace-ink4"], ["--steady-ink4=0", "--trace-ink4"],
    ["--steady-ink4", "--trace-ink4", "--url=PRIVATE"], ["--steady-ink4", "--reshape-only"],
    ["--steady-ink4", "--trace-ink4=0", "--trace-ink4"], ["--steady-ink4", "--trace-ink4="],
    ["--steady-ink4=PRIVATE"], ["--steady-ink4", "--trace-ink4", "PRIVATE"],
  ]) assert.throws(() => parseInkFlags(args), (e) => !String(e).includes("PRIVATE"));
});

test("both screen summaries keep totals and omit resource paths before crossing CDP", async () => {
  const measure = runInNewContext("(" + firstScreen.toString() + ")", {
    document: { fonts: { ready: Promise.resolve() }, images: [] },
    URL, requestAnimationFrame: (next) => next(),
    performance: {
      now: () => 20,
      getEntriesByType: () => ["app.js", "font.woff2", "portraits/lin.webp"].map((path) =>
        ({ name: "https://example.invalid/PRIVATE/" + path + "?PRIVATE", transferSize: 8 })),
    },
  });
  const ordinary = await measure();
  assert.equal(ordinary.js.files[0].path, "/PRIVATE/app.js");
  const summary = await measure(true);
  assert.equal(summary.totalBytes, 24);
  for (const group of ["js", "fonts", "portraits"]) {
    assert.equal(summary[group].requests, 1);
    assert.equal("files" in summary[group], false);
  }
  const report = inkReport({
    browser: "PRIVATE", renderer: { name: "SwiftShader PRIVATE" },
    title: ordinary, adventureChooser: ordinary, warmup: { pixelDraws: 7 },
    stage1: { frames: 18, unknown: "PRIVATE" },
    steady: { frames: 120, ink4: { valid: true, outsideStageFrames: "PRIVATE" } },
  });
  assert.equal(report.renderer.swiftShader, true);
  assert.equal(report.steady.ink4.valid, true);
  assert.equal(report.adventureChooser.portraits.bytes, 8);
  assert.equal("traceInk4" in report, false);
  assert.doesNotMatch(JSON.stringify(report), /PRIVATE|files|path|unknown":/);
});
