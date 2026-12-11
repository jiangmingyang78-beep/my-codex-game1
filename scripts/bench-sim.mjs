import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Session } from "node:inspector/promises";
import { cpus } from "node:os";
import { phaseProfiler } from "./lib/bench-profile.mjs";
import { loadNodeBundle } from "./lib/node-bundle.mjs";

const input = "scripts/lib/bench-scenario.ts";
const baselineUrl = new URL("./perf-baseline.json", import.meta.url);
const args = process.argv.slice(2);
const check = args.includes("--check");
// The ratcheted CI gate retains its original workload and digest.
const chemistry = !check && !args.includes("--legacy");
const scenarioId = chemistry ? "adventure-dense-ink-blizzard-director-v3" : "adventure-dense-ink-blizzard-v1";

function summarize(samples) {
  samples.sort();
  const percentile = (p) => samples[Math.ceil(samples.length * p) - 1];
  return {
    avgMs: samples.reduce((sum, time) => sum + time, 0) / samples.length,
    p95Ms: percentile(.95),
    p99Ms: percentile(.99),
    maxMs: samples.at(-1),
  };
}

function exercise(workload, ticks, samples) {
  for (let i = 1; i <= ticks; i++) {
    if (samples) {
      const begin = performance.now();
      workload.tick(i);
      samples[i - 1] = performance.now() - begin;
    } else workload.tick(i);
    workload.observe(i);
  }
}

async function sampleAllocations(workload, ticks) {
  const session = new Session();
  session.connect();
  const samplingInterval = 32768;
  try {
    await session.post("HeapProfiler.startSampling", {
      samplingInterval,
      includeObjectsCollectedByMajorGC: true,
      includeObjectsCollectedByMinorGC: true,
    });
    exercise(workload, ticks);
    const { profile } = await session.post("HeapProfiler.stopSampling");
    const estimatedBytes = profile.samples.reduce((sum, sample) => sum + sample.size, 0);
    return { samplingIntervalBytes: samplingInterval, estimatedBytes, estimatedBytesPerTick: estimatedBytes / ticks };
  } finally {
    session.disconnect();
  }
}

const { scenario, seed, tickCount } = await loadNodeBundle(input);
const warmup = scenario(chemistry);
exercise(warmup, tickCount);
const expected = warmup.evidence();
const samples = new Float64Array(tickCount);
const workload = scenario(chemistry);
const gc = globalThis.gc;
if (gc) gc();
const startHeap = gc ? process.memoryUsage().heapUsed : null;
exercise(workload, tickCount, samples);
const beforeCollection = gc ? process.memoryUsage().heapUsed : null;
if (gc) gc();
const afterCollection = gc ? process.memoryUsage().heapUsed : null;
const heap = gc ? {
  startBytes: startHeap,
  endBeforeGcBytes: beforeCollection,
  endAfterGcBytes: afterCollection,
  deltaBytes: beforeCollection - startHeap,
  bytesPerTick: (beforeCollection - startHeap) / tickCount,
  retainedDeltaBytes: afterCollection - startHeap,
  retainedBytesPerTick: (afterCollection - startHeap) / tickCount,
} : null;
const evidence = workload.evidence();
assert.deepEqual(evidence, expected);

const metrics = summarize(samples);
const report = {
  scenario: scenarioId, seed, ticks: tickCount, warmupTicks: tickCount,
  runtime: { node: process.version, platform: process.platform, arch: process.arch, cpu: cpus()[0].model },
  ...metrics, heap, coverage: evidence,
};

if (!args.includes("--no-profile")) {
  const profiler = await phaseProfiler();
  profiler.install();
  try {
    const instrumented = await loadNodeBundle(input, [profiler.plugin]);
    const { evidence: profiled, phases } = profiler.measure(() => instrumented.scenario(chemistry), tickCount);
    assert.deepEqual(profiled, evidence);
    report.hotspots = phases;
    if (heap) {
      const allocationRun = scenario(chemistry);
      heap.sampledAllocations = await sampleAllocations(allocationRun, tickCount);
      assert.deepEqual(allocationRun.evidence(), evidence);
    }
  } finally {
    delete globalThis[Symbol.for("emberwood.bench.phaseProfiler")];
  }
}

if (check) {
  const baseline = JSON.parse(readFileSync(baselineUrl, "utf8"));
  assert.equal(baseline.scenario, scenarioId);
  assert.equal(baseline.ticks, tickCount);
  assert.equal(baseline.seed, seed);
  assert.equal(evidence.digest, baseline.coverage.digest);
  assert.ok(Number.isFinite(baseline.p95Ms) && baseline.p95Ms > 0);
  const limitMs = baseline.p95Ms * 1.15;
  const passed = metrics.p95Ms <= limitMs;
  report.budget = { baselineMs: baseline.p95Ms, limitMs, passed };
  if (!passed) {
    console.error(`[bench:sim] p95 ${metrics.p95Ms.toFixed(6)} ms exceeded ${limitMs.toFixed(6)} ms`);
    process.exitCode = 1;
  }
}
console.log(JSON.stringify(report, null, 2));
