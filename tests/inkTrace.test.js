import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import test from "node:test";
import { collectInkTrace, traceErrorCounts } from "../scripts/lib/ink-trace.mjs";
import { summarizeInkTrace } from "../scripts/lib/ink-trace-summary.mjs";

const marks = Array.from({ length: 121 }, (_, i) => ({
  pid: 7, tid: 8, cat: "blink.user_timing", ph: i % 2 ? "R" : "I",
  name: "ember-ink4:" + i, ts: 1_000_000 + i * 10_000,
}));
const anchors = marks.map((_, i) => ({
  callback: i * 10, raf: i * 8, ink: 1, steady: 1, atStage: true, ready: true,
}));
const span = (name, ts, dur, pid = 7, tid = 8) => ({
  name, ts, dur, pid, tid, ph: "X", cat: "devtools.timeline", args: { url: "SENSITIVE_FIXTURE" },
});

test("Ink IV clips and unions complete events by thread without disclosing trace payloads", () => {
  const events = [
    ...marks, span("FireAnimationFrame", 999000, 8000), span("FunctionCall", 1001000, 5000),
    span("MinorGC", 1005000, 3000), span("Layout", 1009000, 3000),
    span("GPUTask", 1002000, 12000, 9, 10), span("SENSITIVE_FIXTURE", 1000000, 20000),
    { ...span("Paint", 1000000, 20000), ph: "B" },
  ];
  const result = summarizeInkTrace(events, anchors.with(1, { ...anchors[1], ink: 0, steady: 0, ready: false }));
  assert.equal(result.valid, true);
  assert.equal(result.intervals, 120);
  assert.equal(result.marks, 121);
  assert.equal(result.noInkDrawFrames, 1);
  assert.equal(result.frames[0].inkDraws, 0);
  assert.equal(result.raf.p95Ms, 8);
  assert.equal(result.callback.p95Ms, 10);
  assert.deepEqual(result.frames.slice(0, 3).map((f) => f.threads.map((t) => [t.coveredMs, t.unexplainedMs])),
    [[[9, 1], [8, 2]], [[2, 8], [4, 6]], [[0, 10]]]);
  assert.doesNotMatch(JSON.stringify(result), /SENSITIVE_FIXTURE|args|url|stack|profile|blink.user_timing|"(pid|tid)":/);
});

test("Ink IV rejects lost, duplicate, reordered, misaligned and cross-thread marks", () => {
  for (const events of [
    marks.slice(0, -1), marks.slice(1), [marks[0], ...marks], marks.toReversed(),
    ...[{ name: "ember-ink4:01" }, { pid: 6 }, { tid: 9 }, { ts: marks[1].ts + 2001 },
      { ts: marks[0].ts }, { cat: "other" }, { ph: "X" }].map((edit) => marks.with(1, { ...marks[1], ...edit })),
    marks.map((e, i) => ({ ...e, ts: e.ts + 100 * i })),
  ]) assert.equal(summarizeInkTrace(events, anchors).valid, false);
  for (const input of [
    anchors.with(0, { ...anchors[0], ready: false }), anchors.slice(1),
    anchors.with(1, { ...anchors[1], atStage: false }), anchors.with(1, { ...anchors[1], steady: 0 }),
    anchors.map((a, i) => i ? { ...a, ink: 0, steady: 0 } : a),
  ]) assert.equal(summarizeInkTrace(marks, input).valid, false);
  const boundary = marks.with(1, { ...marks[1], ts: marks[1].ts + 2000 });
  assert.ok(summarizeInkTrace(boundary, anchors).valid);
});

async function simulate(failure) {
  const session = new EventEmitter();
  const calls = [];
  session.detach = () => calls.push("detach");
  session.send = (name, params) => {
    calls.push(name);
    if (name === "Tracing.start") assert.equal(params.transferMode, "ReturnAsStream");
    if (name === "Tracing.end") {
      session.emit("Tracing.tracingComplete", { stream: "test", dataLossOccurred: failure === "loss" });
    }
    if (name === "IO.close" && failure === "cleanup") throw new Error("SENSITIVE_FIXTURE");
    if (name === "IO.read") {
      if (failure === "read") throw new Error("SENSITIVE_FIXTURE");
      if (failure === "size") return { data: "x".repeat(65536), eof: false };
      const value = failure === "parse" ? "SENSITIVE_FIXTURE" : JSON.stringify({ traceEvents: marks });
      return { data: Buffer.from(value).toString("base64"), base64Encoded: true, eof: true };
    }
  };
  let step = 0;
  const result = await collectInkTrace({ newBrowserCDPSession: () => session }, {
    waitForFunction: () => true,
    evaluate() {
      if (++step === 2 && failure === "capture") throw new Error("SENSITIVE_FIXTURE");
      return anchors;
    },
  });
  assert.deepEqual(calls.slice(-2), ["IO.close", "detach"]);
  assert.equal(calls.filter((c) => c === "Tracing.end").length, 1);
  assert.equal(session.listenerCount("Tracing.tracingComplete"), 0);
  assert.doesNotMatch(JSON.stringify(result), /SENSITIVE_FIXTURE/);
  return result;
}

test("Ink IV subscribes before stopping and cleans up on loss, limits or errors", async () => {
  assert.ok((await simulate()).valid);
  for (const failure of ["loss", "read", "size", "parse", "capture", "cleanup"]) {
    assert.equal((await simulate(failure)).valid, false);
  }
});

test("Ink IV reports only counts and never reads browser error payloads", () => {
  const page = new EventEmitter();
  const counts = traceErrorCounts();
  counts.observe(page);
  const leak = () => { throw new Error("SENSITIVE_FIXTURE"); };
  page.emit("console", { type: () => "info", text: leak });
  assert.doesNotThrow(() => counts.check());
  page.emit("pageerror", { get message() { return leak(); } });
  page.emit("console", { type: () => "error", text: leak });
  page.emit("console", { type: () => "error", text: leak });
  assert.equal(counts.summary(), "pageerror=1, console=2");
  assert.throws(() => counts.check(), { message: "pageerror=1, console=2" });
});
