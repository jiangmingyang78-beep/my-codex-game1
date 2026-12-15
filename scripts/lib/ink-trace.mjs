import { summarizeInkTrace } from "./ink-trace-summary.mjs";

const limit = 16 * 1024 * 1024;
const complete = "Tracing.tracingComplete";
const invalid = (reason) => ({ valid: false, reason });

// Record only error counts. Do not inspect the page's text, messages, stacks or URLs.
export function traceErrorCounts() {
  let pageErrors = 0, consoleErrors = 0;
  const summary = () => `pageerror=${pageErrors}, console=${consoleErrors}`;
  return {
    observe(page) {
      page.on("pageerror", () => { pageErrors++; });
      page.on("console", (event) => { if (event.type() === "error") consoleErrors++; });
    },
    check() {
      if (pageErrors || consoleErrors) throw new Error(summary());
    },
    summary,
  };
}

async function bounded(promise, ms) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("timeout")), ms); }),
    ]);
  } finally { clearTimeout(timer); }
}

// Read Chromium's stream into memory only. Never log a CDP exception, the
// JSON, or a parse failure (error strings can contain source data).
export async function collectInkTrace(browser, page) {
  let session, listener, stream;
  let started = false;
  let ending = false;
  let phase = "session";
  const deadline = performance.now() + 20_000;
  const wait = (promise) => bounded(promise, deadline - performance.now());
  let done;
  try {
    session = await wait(browser.newBrowserCDPSession());
    phase = "readiness";
    await wait(page.evaluate(() => window.runtimePerf.watchInk4()));
    await wait(page.waitForFunction(() => window.runtimePerf.ink4Ready()));
    done = new Promise((resolve) => {
      listener = (payload) => { stream = payload.stream; resolve(payload); };
      session.on(complete, listener);
    });
    phase = "start";
    started = true;
    await wait(session.send("Tracing.start", {
      transferMode: "ReturnAsStream", streamFormat: "json", streamCompression: "none",
      traceConfig: {
        recordMode: "recordUntilFull", traceBufferSizeInKb: limit / 1024,
        excludedCategories: ["*"],
        includedCategories: ["blink.user_timing", "devtools.timeline", "v8", "gpu"],
      },
    }));
    phase = "capture";
    const anchors = await wait(page.evaluate(() => window.runtimePerf.traceInk4()));
    phase = "stop";
    ending = true;
    await wait(session.send("Tracing.end"));
    const result = await wait(done);
    if (result.dataLossOccurred !== false) return invalid("trace-loss");
    if (!stream) return invalid("missing-stream");
    phase = "stream";
    const chunks = [];
    let size = 0;
    for (;;) {
      const { data, base64Encoded, eof } = await wait(session.send("IO.read", { handle: stream, size: 65536 }));
      const bytes = Buffer.from(data, base64Encoded ? "base64" : "utf8");
      size += bytes.length;
      if (size > limit) return invalid("trace-too-large");
      chunks.push(bytes);
      if (eof) break;
      if (!bytes.length || performance.now() >= deadline) return invalid("incomplete-stream");
    }
    phase = "parse";
    const { traceEvents } = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    const summary = summarizeInkTrace(traceEvents, anchors);
    if (performance.now() > deadline) return invalid("trace-timeout");
    return { ...summary, bytes: size };
  } catch {
    return invalid(performance.now() >= deadline - 1 ? "trace-timeout" : phase);
  } finally {
    // The caller also closes the disposable browser even on failure.
    if (session) {
      let failed = false;
      const cleanup = async (call) => {
        try { await bounded(call(), 1000); }
        catch { failed = true; }
      };
      if (started && !ending) await cleanup(() => session.send("Tracing.end"));
      if (started && !stream) await cleanup(() => done);
      if (listener) session.off(complete, listener);
      if (stream) await cleanup(() => session.send("IO.close", { handle: stream }));
      await cleanup(() => session.detach());
      if (failed) return invalid("cleanup");
    }
  }
}
