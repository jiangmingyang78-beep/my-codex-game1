import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { expect, test } from "@playwright/test";

// The CLI starts a fresh Chromium and a local preview. Do not attach CDP to the test runner.
test("Ink IV CLI keeps its CDP window opt-in and its reports anonymous", async ({ browserName }) => {
  test.skip(browserName !== "chromium", "The diagnostic uses Chromium CDP");
  test.setTimeout(150_000);
  for (const trace of [false, true]) {
    const { stdout } = await promisify(execFile)(process.execPath, [
      "scripts/check-runtime-perf.mjs", "--seed=42", "--uncapped", "--steady-ink4",
      "--trace-ink4=" + trace,
    ], { timeout: 70_000, maxBuffer: 4 * 1024 * 1024 });
    const report = JSON.parse(stdout);
    expect(report.steady.ink4.valid).toBe(true);
    expect("traceInk4" in report).toBe(trace);
    expect(/"(?:files|path|pid|tid|args|url|stack)"\s*:/.test(stdout)).toBe(false);
    if (trace) {
      expect(report.traceInk4.valid).toBe(true);
      expect(report.traceInk4.marks).toBe(121);
      expect(report.traceInk4.frames).toHaveLength(120);
    }
  }
});
