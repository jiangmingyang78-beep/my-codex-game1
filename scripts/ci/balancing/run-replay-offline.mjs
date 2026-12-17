// node scripts/ci/balancing/run-replay-offline.mjs <audited 6-shard history with cohort.json> [seconds per extra launch ...]
// No workflow outputs. Durations model test bodies + recorded start offsets + extra launches.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { discover } from "../../plan-browser-matrix.mjs";
import { balance, collect, readReports, train } from "./history.mjs";
import { fit, withRunner } from "./normalize-offline.mjs";

export function batches(files, weights, count = 18) {
  // Target descending shares, default 18:17:...:1. Pack large files first, dispatch large batches first.
  const queue = Array.from({ length: count }, (_, i) => ({ files: [], ms: 0, share: count - i }));
  for (const file of files.toSorted((a, b) => weights[b] - weights[a])) {
    const bin = queue.reduce((a, b) => a.ms / a.share <= b.ms / b.share ? a : b);
    bin.files.push(file);
    bin.ms += weights[file];
  }
  return queue.sort((a, b) => b.ms - a.ms);
}

function* permutations(items) {
  if (!items.length) yield [];
  for (const item of items) {
    for (const rest of permutations(items.filter((other) => other !== item))) yield [item, ...rest];
  }
}

function simulate(costs, runners, overhead) {
  const finish = runners.map((r) => r.offset);
  const busy = runners.map(() => 0);
  for (const [i, cost] of costs.entries()) {
    // Static jobs have fixed assignments. For a queue even a late starter can miss a batch.
    const index = costs.length === 6 ? i : finish.indexOf(Math.min(...finish));
    const elapsed = cost * runners[index].factor + (busy[index] ? overhead : 0);
    finish[index] += elapsed;
    busy[index] += elapsed;
  }
  return { wall: Math.max(...finish), work: busy.reduce((a, b) => a + b) };
}

export function replayOffline(reports, counts, launchCosts = [0, 20, 45]) {
  assert(launchCosts.length && launchCosts.every((s) => Number.isFinite(s) && s >= 0),
    "Expected nonnegative seconds per extra launch");
  const samples = collect(reports, 6, counts).map((s) => withRunner(s, reports));
  const files = [...counts.production.keys()].sort();
  const results = [];
  for (const sample of samples) {
    const { source, offsets } = sample;
    if (train(samples, 6, source.start).sources.length < 2) continue;
    const model = fit(samples, source.start);
    const totals = model.normalize(sample).totals;
    const runners = offsets.map((offset, i) => {
      const report = reports.find((r) => r.run === source.run && r.sha === source.sha &&
        r.attempt === source.attempt && r.shard === "production-" + (i + 1));
      return { offset, factor: model.factor(report.runner.cpu) };
    });
    // Keep the observed launch sequence fixed. Permuting whole (CPU, offset)
    // pairs would only rename the queue workers, giving identical schedules.
    const orders = [...permutations(runners)].map((order) =>
      order.map(({ factor }, i) => ({ factor, offset: offsets[i] })));
    assert.equal(orders.length, 720);
    const summarize = (plan, bins, extraSeconds) => {
      assert.deepEqual(bins.flatMap((bin) => bin.files).sort(), files);
      assert(bins.every((bin) => bin.files.length > 0));
      const costs = bins.map((bin) => bin.files.reduce((ms, file) => ms + totals.get(file), 0));
      const trials = orders.map((order) => simulate(costs, order, extraSeconds * 1000));
      const minutes = (key, percentile) => {
        const values = trials.map((trial) => trial[key]).sort((a, b) => a - b);
        return +(values[Math.ceil(values.length * percentile) - 1] / 60000).toFixed(2);
      };
      results.push({ run: source.run, prior: model.raw.sources.length, plan, extraSeconds,
        wallP50: minutes("wall", 0.5), wallP90: minutes("wall", 0.9), runnerP50: minutes("work", 0.5) });
    };
    for (const plan of ["raw", "normalized"]) {
      const allocation = balance(files, 6, model[plan], source.start);
      assert.equal(allocation.missing, 0);
      summarize(plan, allocation.bins, 0);
    }
    const queue = batches(files, model.normalized.weights);
    for (const extra of launchCosts) summarize("dynamic18", queue, extra);
  }
  assert(results.length, "Need a holdout after two complete eligible runs");
  return results;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const reports = readReports(process.argv[2], 6);
  const groups = Map.groupBy(discover("production"), (row) => row.file);
  const production = new Map([...groups].map(([file, rows]) => [file, rows.length]));
  const visual = discover("visual-snapshots", ["--update-snapshots=none"]).length;
  console.log("Offline estimates in minutes, production only. 720 runner orders per scenario.");
  const costs = process.argv.slice(3).map((arg) => arg.trim() ? Number(arg) : NaN);
  console.table(replayOffline(reports, { production, visual }, costs.length ? costs : undefined));
}
