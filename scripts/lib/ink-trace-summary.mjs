// Coverage is wall-clock overlap, not exclusive CPU time or a GPU/JS diagnosis.
// No event arguments, arbitrary names, metadata, URLs, or raw timestamps leave this parser.
const allowed = new Set([
  "FireAnimationFrame", "FunctionCall", "RunMicrotasks", "MajorGC", "MinorGC",
  "UpdateLayoutTree", "Layout", "Paint", "CompositeLayers", "RasterTask",
  "GPUTask", "Scheduler::RunTask", "GpuCommandBufferStub::OnAsyncFlush", "DrawFrame", "SwapBuffers",
]);
const channels = new Set(["devtools.timeline", "v8", "gpu"]);
const prefix = "ember-ink4:";
const identity = (e) => Number.isSafeInteger(e.pid) && Number.isSafeInteger(e.tid);
const invalid = (reason) => ({ valid: false, reason });

function union(ranges) {
  let length = 0;
  let end = -Infinity;
  for (const [a, b] of ranges.sort((x, y) => x[0] - y[0])) {
    length += Math.max(0, b - Math.max(end, a));
    end = Math.max(end, b);
  }
  return length / 1000;
}

function coverage(track, start, end) {
  const spans = [];
  const groups = new Map();
  for (const { name, ts, dur } of track.spans) {
    if (ts >= end || ts + dur <= start) continue;
    const range = [Math.max(start, ts), Math.min(end, ts + dur)];
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(range);
    spans.push(range);
  }
  const coveredMs = union(spans);
  return {
    thread: track.id, coveredMs,
    unexplainedMs: Math.max(0, (end - start) / 1000 - coveredMs),
    events: Array.from(groups, ([name, ranges]) => ({ name, ms: union(ranges) })),
  };
}

export function summarizeInkTrace(events, anchors) {
  if (!Array.isArray(events) || !Array.isArray(anchors)) return invalid("format");
  if (anchors[0]?.ready !== true || !anchors[0].ink) return invalid("mark-zero-not-ready");
  if (anchors.length !== 121) return invalid("incomplete-window");
  const marks = [];
  const tracks = new Map();
  function thread(e) {
    const key = e.pid + ":" + e.tid;
    if (!tracks.has(key)) tracks.set(key, { id: tracks.size, spans: [] });
    return tracks.get(key);
  }
  for (const e of events) {
    if (!e || typeof e.name !== "string") continue;
    const mark = e.name === "performance.mark" ? e.args?.markName : e.name;
    if (e.cat === "blink.user_timing" && typeof mark === "string" && mark.startsWith(prefix)) {
      if (!["R", "I"].includes(e.ph) || mark !== prefix + marks.length ||
          !identity(e) || !Number.isFinite(e.ts)) return invalid("mark-order-or-format");
      const prev = marks.at(-1);
      if (prev && (e.pid !== prev.pid || e.tid !== prev.tid || e.ts <= prev.ts))
        return invalid("mark-thread-or-time");
      marks.push({ pid: e.pid, tid: e.tid, ts: e.ts });
    } else if (e.ph === "X" && allowed.has(e.name) && typeof e.cat === "string" && e.cat.split(",").some((c) => channels.has(c)) &&
        identity(e) && Number.isFinite(e.ts) && Number.isFinite(e.dur) && e.dur > 0) {
      thread(e).spans.push({ name: e.name, ts: e.ts, dur: e.dur });
    }
  }
  if (marks.length !== anchors.length) return invalid("mark-count");
  const main = thread(marks[0]);
  const frames = [];
  let inkDraws = 0;
  for (let i = 0; i < anchors.length; i++) {
    const a = anchors[i];
    if (a?.atStage !== true || !Number.isFinite(a.callback) || !Number.isFinite(a.raf) ||
        !Number.isSafeInteger(a.ink) || a.ink < 0 || a.ink !== a.steady) return invalid("contaminated-window");
    if (i === 0) continue;
    const prev = anchors[i - 1];
    const callbackMs = a.callback - prev.callback;
    const rafMs = a.raf - prev.raf;
    const start = marks[i - 1].ts;
    const end = marks[i].ts;
    const traceMs = (end - start) / 1000;
    if (callbackMs <= 0 || rafMs < 0 || Math.abs(traceMs - callbackMs) > 2 ||
        Math.abs((end - marks[0].ts) / 1000 - (a.callback - anchors[0].callback)) > 2)
      return invalid("clock-mismatch");
    const threads = [coverage(main, start, end)];
    for (const t of tracks.values()) {
      if (t === main) continue;
      const other = coverage(t, start, end);
      if (other.coveredMs) threads.push(other);
    }
    inkDraws += a.ink;
    frames.push({ index: i, rafMs, callbackMs, traceMs, inkDraws: a.ink, threads });
  }
  if (!inkDraws) return invalid("no-ink");
  const stats = (key) => {
    const ms = frames.map((f) => f[key]).sort((a, b) => a - b);
    return { p95Ms: ms[Math.ceil(ms.length * .95) - 1], maxMs: ms.at(-1),
      over100Ms: ms.filter((t) => t > 100).length, over250Ms: ms.filter((t) => t > 250).length };
  };
  return {
    valid: true, intervals: frames.length, marks: marks.length, inkDraws,
    noInkDrawFrames: frames.filter((f) => !f.inkDraws).length,
    raf: stats("rafMs"), callback: stats("callbackMs"),
    coverage: "First thread is the callback thread. Whitelisted complete events only; missing means unobserved. Event groups and threads overlap; do not sum them.",
    frames,
  };
}
