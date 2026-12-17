// Offline only. Inputs: audited six-shard timing directory and <run>.json Actions jobs responses.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { discover } from "../../plan-browser-matrix.mjs";
import { collect, readReports, train } from "./history.mjs";
import { fit, withRunner } from "./normalize-offline.mjs";

const [, , directory, jobsDir, sync = "10"] = process.argv;
const syncMs = Number(sync) * 1000;
assert(directory && jobsDir && sync.trim() && Number.isFinite(syncMs) && syncMs >= 0,
  "Usage: run-static-offline.mjs history-dir jobs-dir [sync-seconds]");
const reports = readReports(directory, 6);
const groups = Map.groupBy(discover("production"), (row) => row.file);
const production = new Map([...groups].map(([file, rows]) => [file, rows.length]));
const visual = discover("visual-snapshots", ["--update-snapshots=none"]).length;
const samples = collect(reports, 6, { production, visual }).map((s) => withRunner(s, reports));
const files = [...production.keys()].sort();
const sum = (values) => values.reduce((a, b) => a + b, 0);
const minutes = (ms) => +(ms / 60000).toFixed(2);
const median = (values) => {
  const sorted = values.toSorted((a, b) => a - b);
  return (sorted[Math.floor((sorted.length - 1) / 2)] + sorted[Math.floor(sorted.length / 2)]) / 2;
};

// Reuse the measured six slots. Enumerate all ways to add up to six copies without
// changing the original six. These are sensitivity scenarios, not independent runs.
function* extras(slots, n, start = 0) {
  if (!n) return yield [];
  for (let i = start; i <= slots.length - n; i++) {
    for (const rest of extras(slots, n - 1, i + 1)) yield [slots[i], ...rest];
  }
}

function assign(weights, slots, power) {
  const bins = slots.map(({ predicted }) => ({ cost: predicted ** power, load: 0, files: [] }));
  for (const file of files.toSorted((a, b) => weights[b] - weights[a])) {
    const finish = (bin) => (bin.load + weights[file]) * bin.cost;
    const target = bins.reduce((a, b) => finish(a) <= finish(b) ? a : b);
    target.files.push(file);
    target.load += weights[file];
  }
  assert(bins.every((bin) => bin.files.length));
  assert.deepEqual(bins.flatMap((bin) => bin.files).sort(), files);
  return bins;
}

const rows = [];
const errors = [];
for (const sample of samples) {
  const { run, start, attempt, sha } = sample.source;
  if (train(samples, 6, start).sources.length < 2) continue;
  const model = fit(samples, start);
  const weights = model.normalized.weights;
  assert(files.every((file) => weights[file] > 0));
  const { jobs } = JSON.parse(readFileSync(join(jobsDir, run + ".json"), "utf8"));
  function duration(shard) {
    const found = jobs.filter((j) => String(j.run_id) === run && j.run_attempt === attempt &&
      j.name.split(" / ").at(-1).startsWith(shard + " (") && !j.name.includes("native control"));
    assert.equal(found.length, 1);
    const [job] = found;
    assert.equal(job.conclusion, "success");
    return Date.parse(job.completed_at) - Date.parse(job.started_at);
  }
  const visualMs = duration("visual-snapshots");
  const costs = new Map();
  const slots = Array.from({ length: 6 }, (_, i) => {
    const shard = "production-" + (i + 1);
    const report = reports.find((r) => r.run === run && r.sha === sha && r.attempt === attempt && r.shard === shard);
    const selected = [...new Set(report.tests.map((t) => t.file))];
    // The planner gets only the prior CPU prediction. Score it using the held-out
    // file ratios, never by reapplying its own prediction to the assigned work.
    const observed = median(selected.map((file) => sample.totals.get(file) / weights[file]));
    const predicted = model.factor(report.runner.cpu);
    const overhead = duration(shard) - sum(selected.map((file) => sample.totals.get(file)));
    assert(observed > 0 && overhead >= 0);
    for (const file of selected) costs.set(file, sample.totals.get(file) / observed);
    errors.push({ run, shard, cpu: report.runner.cpu, predicted, observed });
    return { predicted, observed, overhead };
  });
  for (const parts of [6, 8, 10, 12]) {
    for (const power of [0, 0.5, 1]) {
      const trials = [];
      for (const more of extras(slots, parts - 6)) {
        const runners = slots.concat(more);
        const times = assign(weights, runners, power).map((bin, i) =>
          sum(bin.files.map((file) => costs.get(file))) * runners[i].observed +
          runners[i].overhead + (power ? syncMs : 0));
        trials.push({ wall: Math.max(visualMs, ...times), work: visualMs + sum(times) });
      }
      rows.push({ run, parts, power, scenarios: trials.length,
        wall: minutes(median(trials.map((t) => t.wall))), work: minutes(median(trials.map((t) => t.work))) });
    }
  }
}
assert(rows.length, "No eligible holdout");
console.log("Modeled minutes incl. job overhead and visual. Power 0 = equal, 0.5 = partial, 1 = full.");
console.table(rows);
for (const power of [0, 0.5, 1]) {
  const error = errors.map(({ predicted, observed }) => Math.abs(predicted ** power / observed - 1));
  console.log("Power", power, "held-out shards", error.length, "median absolute % error", (100 * median(error)).toFixed(2));
}
