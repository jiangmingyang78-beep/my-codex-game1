// Run from the repository root with node tools/trace-graph-benchmark.mjs.
// Measure only projection. Restore immediately before each fresh sample so
// allocation pressure remains visible. No outlier removal or forced GC.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { closeSync, openSync, readSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import { PerformanceObserver } from "node:perf_hooks";
import { createServer } from "../src/frontend/node_modules/vite/dist/node/index.js";

// Optional Linux diagnostic. The two scheduler reads enclose the wall
// interval. Subtract all time outside it to bound the wait inside it.
// A zero wait does not rule out VM pauses, blocking, or unavailable stats.
const threadMs = process.argv.includes("--thread-clock")
  ? createRequire(import.meta.url)("../.cache/trace-clock.node") : null;
const diagnose = !!threadMs || process.argv.includes("--sched-diagnostics");
const buffer = Buffer.alloc(128);
function queueNs(fd) {
  const n = readSync(fd, buffer, 0, buffer.length, 0);
  const a = buffer.indexOf(32);
  const b = buffer.indexOf(32, a + 1);
  assert.ok(a > 0 && b > a + 1 && b < n, "invalid schedstat");
  let value = 0;
  for (let j = a + 1; j < b; j++) value = value * 10 + buffer[j] - 48;
  return value;
}

// F1 roadmap budget per 100 events. Keep cold calls separate so fast
// cache hits cannot offset a slow first projection or a slow miss path.
const coldBudgetMs = 2;
const warmBudgetMs = 1;
function summarize(times, budgetMs) {
  assert.ok(times.length && times.every(t => Number.isFinite(t) && t >= 0));
  const meanMs = times.reduce((sum, t) => sum + t, 0) / times.length;
  const sorted = [...times].sort((a, b) => a - b);
  const mid = Math.floor(times.length / 2);
  return {
    samples: times.length, meanMs, budgetMs, pass: meanMs < budgetMs,
    medianMs: (sorted[mid] + sorted[Math.floor((times.length - 1) / 2)]) / 2,
    p95Ms: sorted[Math.ceil(times.length * 0.95) - 1],
    maxMs: sorted.at(-1), over: times.filter(t => t >= budgetMs).length,
  };
}
function report(scenario, times) {
  const stats = summarize(times, scenario === "cold" ? coldBudgetMs : warmBudgetMs);
  console.log("result", JSON.stringify({ scenario, ...stats }));
  if (!stats.pass) process.exitCode = 1;
}

const coldSample = process.argv.includes("--cold-sample");
if (!coldSample) {
  console.log(process.version, os.cpus()[0].model, "100 events, 1000 warmups per warm case");
  const cold = Array.from({ length: 10 }, () => {
    const output = execFileSync(process.execPath, [import.meta.filename, "--cold-sample"], { encoding: "utf8" });
    return JSON.parse(output).elapsed;
  });
  console.log("cold samples", JSON.stringify(cold));
  report("cold", cold);
}

const server = await createServer({
  configFile: false, root: process.cwd(),
  resolve: { alias: { "@": process.cwd() + "/src/frontend/src" } },
  server: { middlewareMode: true, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
});
let fd;
try {
  if (diagnose) fd = openSync("/proc/thread-self/schedstat", "r");
  const { newWorld, dispatch, commitDescent, restoreJournal } =
    await server.ssrLoadModule("/src/frontend/src/timeline/events.ts");
  const { traceGraph } = await server.ssrLoadModule("/src/frontend/src/timeline/projections/traceGraph.ts");
  const camp = { era: "present", kind: "survivor" };
  const deer = { era: "future", kind: "deer" };
  const device = { unlockedHeroes: [], metaUnlocks: [] };
  const base = { worldId: "bench", zone: "valley", presentDay: 1 };
  const start = dispatch(newWorld(base.worldId), Array.from({ length: 97 }, (_, i) =>
    ({ ...base, commandId: "f" + i, kind: "present.fell", amount: 1 })));
  const away = commitDescent(start, { txId: "out", route: { activeForm: camp, targetForm: deer } }, device);
  const seen = dispatch(away, [{ ...base, commandId: "observe:out", kind: "future.observe", landmark: "canal" }]);
  const world = commitDescent(seen, { txId: "return", route: { activeForm: deer, targetForm: camp } }, device);
  const other = dispatch(start, Array.from({length:3}, (_,i) =>
    ({ ...base, commandId: "extra" + i, kind: "present.fell", amount: 1 })));
  const forest = dispatch(newWorld(base.worldId), Array.from({ length: 100 }, (_, i) =>
    ({ ...base, commandId: "p" + i, kind: "present.replant", amount: 1 })));
  const histories = [world, other, forest];
  assert.equal(forest.events.length, 100);
  assert.equal(world.events.length, 100);
  assert.equal(other.events.length, 100);
  if (coldSample) {
    const t = performance.now();
    const nodes = traceGraph(world);
    const elapsed = performance.now() - t;
    assert.equal(nodes[2].notes[1].en.endsWith("dry."), true);
    console.log(JSON.stringify({ elapsed }));
  } else for (const scenario of ["restored", "repeated", "alternating", "rebuilt", "misses"]) {
    const times = [];
    const slow = [];
    const collections = [];
    const observer = (diagnose || process.argv.includes("--gc-diagnostics")) &&
      new PerformanceObserver(list => collections.push(...list.getEntries()));
    if (observer) observer.observe({ entryTypes: ["gc"] });
    for (let i = -1000; i < 10000; i++) {
      const source = scenario === "misses" ? histories[(i + 1000) % 3] : (scenario === "alternating" || scenario === "rebuilt") && i % 2 ? other : world;
      const journal = scenario === "restored" || scenario === "rebuilt"
        ? restoreJournal(source.worldId, source.events) : source;
      const outer = diagnose ? performance.now() : 0;
      const before = diagnose ? queueNs(fd) : 0;
      // CPU interval encloses the unmodified wall timer. Its delta is an
      // upper bound including any work by the timer and the clock probe.
      const cpu = threadMs?.();
      const t = performance.now();
      const nodes = traceGraph(journal);
      const elapsed = performance.now() - t;
      if (elapsed >= warmBudgetMs && i >= 0) {
        let scheduling;
        if (diagnose) {
          const cpuUpperMs = threadMs ? threadMs() - cpu : undefined;
          const waitMs = (queueNs(fd) - before) / 1e6;
          const outsideMs = performance.now() - outer - elapsed;
          const minWaitMs = Math.max(0, Math.min(elapsed, waitMs - outsideMs));
          scheduling = { cpuUpperMs, waitMs, outsideMs, minWaitMs, remainingMaxMs: elapsed - minWaitMs };
        }
        slow.push({ i, t, elapsed, scheduling });
      }
      if (source === forest) assert.equal(nodes[1].status, "undiscovered");
      else if (source === other) assert.equal(nodes[2].status, "undiscovered");
      else assert.equal(nodes[2].notes[1].en.endsWith("dry."), true);
      if (i >= 0) times.push(elapsed);
    }
    if (observer) {
      // V8 reports GC entries after control returns to the event loop.
      await new Promise(resolve => setImmediate(() => setImmediate(resolve)));
      collections.push(...observer.takeRecords());
      observer.disconnect();
      console.log("GC events", collections.length);
    }
    for (const { i, t, elapsed, scheduling } of slow) {
      const gc = collections.filter(e => e.startTime < t + elapsed && e.startTime + e.duration > t);
      console.log("slow", JSON.stringify({ scenario, i, elapsed, ...scheduling, gcOverlapMs: observer ? gc.map(e => Math.min(t + elapsed, e.startTime + e.duration) - Math.max(t, e.startTime)) : undefined }));
    }
    assert.equal(times.length, 10000);
    report(scenario, times);
  }
} finally {
  if (fd !== undefined) closeSync(fd);
  await server.close();
}
