import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const version = createRequire(import.meta.url)("@playwright/test/package.json").version;
export const profile = "linux-x64-4/noble/chromium/" + version;
const maxAge = 30 * 86400000;
const positive = (n) => Number.isSafeInteger(n) && n > 0;
const validFile = (file) => /^tests\/e2e\/([\w.-]+\/)*[\w.-]+\.smoke\.spec\.ts$/.test(file) &&
  !file.split("/").some((part) => part === "." || part === "..");

function checkSource({ run, sha, attempt, start }) {
  assert(/^[1-9]\d*$/.test(run) && typeof run === "string" && /^[a-f0-9]{40}$/.test(sha), "Invalid run or SHA");
  assert(positive(attempt) && positive(start), "Invalid attempt or start");
}

function sample(reports, parts, counts) {
  const shards = Array.from({ length: parts }, (_, i) => "production-" + (i + 1));
  const byShard = new Map();
  const ids = new Set();
  const totals = new Map();
  const observed = new Map();
  for (const report of reports) {
    checkSource(report);
    const { runner, shard, tests, expected } = report;
    assert(report.version === 1 && report.status === "passed", "Invalid version or failed shard");
    assert(runner.os === "linux" && runner.arch === "x64" && runner.cores === 4, "Incompatible runner");
    assert(shards.includes(shard) || shard === "visual-snapshots", "Unexpected shard");
    if (byShard.has(shard)) {
      assert.deepEqual(report, byShard.get(shard), "Conflicting duplicate shard");
      continue;
    }
    byShard.set(shard, report);
    assert(positive(expected) && expected === tests.length && Number.isFinite(report.duration) &&
      report.duration > 0, "Incomplete shard");
    const files = new Set();
    for (const test of tests) {
      assert(typeof test.id === "string" && test.id && !ids.has(test.id), "Duplicate or missing timing ID");
      ids.add(test.id);
      assert(test.status === "passed" && test.retry === 0 && Number.isFinite(test.duration) &&
        test.duration >= 0, "Invalid test measurement");
      if (shard === "visual-snapshots") {
        assert(test.file === "tests/e2e/opt-stack-snapshots.spec.ts", "Invalid visual test");
        continue;
      }
      assert(validFile(test.file) && (files.has(test.file) || !totals.has(test.file)), "Split or invalid file");
      files.add(test.file);
      totals.set(test.file, (totals.get(test.file) ?? 0) + test.duration);
      observed.set(test.file, (observed.get(test.file) ?? 0) + 1);
    }
  }
  assert(shards.every((id) => byShard.has(id)), "Missing shard");
  assert(byShard.get("visual-snapshots")?.expected === counts.visual, "Incomplete visual coverage");
  assert.deepEqual(observed, counts.production, "Incomplete production coverage");
  const starts = shards.map((id) => byShard.get(id).start);
  const { run, sha, attempt } = reports[0];
  const source = { run, sha, attempt, start: Math.min(...starts) };
  const end = Math.ceil(Math.max(...reports.map((r) => r.start + r.duration)));
  return { source, parts, totals, offsets: starts.map((n) => n - source.start), end };
}

function identity({ run, sha, attempt }) {
  return JSON.stringify([run, sha, attempt]);
}

export function collect(reports, parts, counts, warn = console.warn) {
  assert([6, 12].includes(parts), "Expected 6 or 12 shards");
  const samples = [];
  for (const [key, group] of Map.groupBy(reports, identity)) {
    try {
      samples.push(sample(group, parts, counts));
    } catch (error) {
      warn("Ignoring run " + key + ": " + error.message.split("\n")[0]);
    }
  }
  return samples.sort((a, b) => a.source.start - b.source.start ||
    identity(a.source).localeCompare(identity(b.source), "en"));
}

// Supply one audited corpus per Playwright/image version. Reporter v1 has no image tag.
export function readReports(directory, parts) {
  const metadata = JSON.parse(readFileSync(join(directory, "cohort.json"), "utf8"));
  assert.deepEqual(metadata, { profile, parts }, "Wrong history cohort");
  return readdirSync(directory, { recursive: true }).sort()
    .filter((name) => name !== "cohort.json" && name.endsWith(".json"))
    .map((name) => JSON.parse(readFileSync(join(directory, name), "utf8")));
}

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function train(samples, parts, now) {
  const window = samples.filter(({ source, end, parts: size }) => size === parts && source.start >= now - maxAge && end <= now).slice(-20);
  const values = new Map();
  for (const { totals } of window) {
    for (const [file, duration] of totals) {
      if (!values.has(file)) values.set(file, []);
      values.get(file).push(duration);
    }
  }
  const weights = Object.fromEntries([...values.keys()].sort().map((file) => [file, median(values.get(file))]));
  return { profile, parts, sources: window.map((s) => s.source), weights };
}

export function balance(files, parts, data, now = Date.now()) {
  assert([6, 12].includes(parts) && data.parts === parts && data.profile === profile, "Incompatible history");
  const { sources, weights } = data;
  assert(sources.length >= 2 && sources.length <= 20, "Need 2–20 complete comparable runs");
  assert(new Set(sources.map(identity)).size === sources.length, "Duplicate source");
  for (const source of sources) {
    checkSource(source);
    assert(source.start <= now && source.start >= now - maxAge, "Stale or future history");
  }
  const entries = Object.entries(weights);
  assert(entries.length && entries.every(([file, ms]) => validFile(file) && Number.isFinite(ms) && ms >= 0),
    "Invalid weights");
  const known = files.filter((file) => Object.hasOwn(weights, file));
  assert(known.length && files.length >= parts, "Insufficient known files or groups");
  const fallback = median(known.map((file) => weights[file]));
  const work = files.map((file) => ({ file, ms: weights[file] ?? fallback }))
    .sort((a, b) => b.ms - a.ms || (a.file < b.file ? -1 : 1));
  const bins = Array.from({ length: parts }, () => ({ files: [], ms: 0 }));
  for (const { file, ms } of work) {
    const bin = bins.reduce((a, b) => a.ms < b.ms || (a.ms === b.ms && a.files.length <= b.files.length) ? a : b);
    bin.files.push(file);
    bin.ms += ms;
  }
  return { bins, missing: 1 - known.length / files.length };
}
