// Offline only. Inputs: audited six-shard timing directory and <run>.json Actions jobs responses.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { compareHybrid } from "./hybrid-offline.mjs";
import { estimate, decide } from "./confidence-offline.mjs";
import { discover, planBrowserMatrix } from "../../plan-browser-matrix.mjs";
import { collect, readReports, train } from "./history.mjs";
import { assign } from "./static-assignment.mjs";
import { fit, withRunner } from "./normalize-offline.mjs";

const [, , directory, jobsDir, sync = "10"] = process.argv;
const syncMs = Number(sync) * 1000;
assert(directory && jobsDir && sync.trim() && Number.isFinite(syncMs) && syncMs >= 0,
  "Usage: run-static-offline.mjs history-dir jobs-dir [sync-seconds] [--confidence | --hybrid]");
const reports = readReports(directory, 6);
const groups = Map.groupBy(discover("production"), (row) => row.file);
const production = new Map([...groups].map(([file, rows]) => [file, rows.length]));
const visualRows = discover("visual-snapshots", ["--update-snapshots=none"]);
const visual = visualRows.length;
const hybrid = process.argv[5] === "--hybrid";
const confidence = hybrid || process.argv[5] === "--confidence";
const native = [];
if (confidence) {
  planBrowserMatrix(6, (target, shard) => {
    if (target === "visual-snapshots") return visualRows.map((r) => r.id);
    if (!shard) return [...groups.values()].flat().map((r) => r.id);
    const selected = discover("production", ["--shard=" + shard]);
    native.push({ files: [...new Set(selected.map((r) => r.file))] });
    return selected.map((r) => r.id);
  });
  assert.deepEqual(native.flatMap((bin) => bin.files).sort(), [...groups.keys()].sort());
}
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

// Replay other successful jobs relative to matrix start. With a common planning
// barrier, excess demand is a stall risk, not an estimate of actual queue time.
function overlaps(jobs) {
  const active = jobs.filter((j) => j.conclusion === "success");
  const browser = (j) => /(?:production-\d+|visual-snapshots) \(/.test(j.name);
  const first = Math.min(...active.filter(browser).map((j) => Date.parse(j.started_at)));
  const last = Math.max(...active.filter(browser).map((j) => Date.parse(j.completed_at)));
  return active.filter((j) => !browser(j) && Date.parse(j.started_at) < last && Date.parse(j.completed_at) > first)
    .map((j) => [Math.max(0, Date.parse(j.started_at) - first), Date.parse(j.completed_at) - first]);
}

function peak(jobs) {
  return Math.max(...jobs.map(([start]) => jobs.filter(([a, b]) => a <= start && start < b).length));
}

const rows = [];
const runs = [];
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
      ((confidence && j.name === shard) || j.name.split(" / ").at(-1).startsWith(shard + " (")) && !j.name.includes("native control"));
    assert.equal(found.length, 1);
    const [job] = found;
    assert.equal(job.conclusion, "success");
    return Date.parse(job.completed_at) - Date.parse(job.started_at);
  }
  const visualMs = duration("visual-snapshots");
  const other = overlaps(jobs);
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
    return { predicted, observed, overhead, cpu: report.runner.cpu };
  });
  if (confidence) {
    const estimates = slots.map((slot) => estimate(model, samples, slot.cpu));
    if (hybrid) {
      rows.push(...compareHybrid({ run, files, weights, estimates, native, model, slots, costs, visualMs, syncMs }));
      continue;
    }
    const guarded = decide(files, weights, estimates, native);
    const strict = decide(files, weights, estimates.map((e) => e?.kind === "direct" ? e : undefined), native);
    const score = (bins) => {
      assert.deepEqual(bins.flatMap((bin) => bin.files).sort(), files);
      const times = bins.map((bin, i) => sum(bin.files.map((f) => costs.get(f))) *
        slots[i].observed + slots[i].overhead + syncMs);
      return [minutes(Math.max(visualMs, ...times)), minutes(visualMs + sum(times))].join("/");
    };
    rows.push({ run, neutral: score(assign(files, weights, slots, 1)), directOnly: score(strict.bins),
      guarded: score(guarded.bins), mode: guarded.mode });
    estimates.forEach((e, i) => {
      if (e?.kind !== "direct") console.log(run, i + 1, slots[i].cpu, e ?? "unresolved",
        "observed", slots[i].observed.toFixed(3));
    });
    continue;
  }
  for (const parts of [6, 8, 10, 12]) {
    for (const power of [0, 0.5, 1]) {
      const trials = [];
      for (const more of extras(slots, parts - 6)) {
        const runners = slots.concat(more);
        const times = assign(files, weights, runners, power).map((bin, i) =>
          sum(bin.files.map((file) => costs.get(file))) * runners[i].observed +
          runners[i].overhead + (power ? syncMs : 0));
        trials.push({ times, wall: Math.max(visualMs, ...times), work: visualMs + sum(times) });
      }
      if (power === 1) {
        // Pick the scenario closest to median wall time. Preserve individual job lengths.
        const wall = median(trials.map((t) => t.wall));
        const chosen = trials.reduce((a, b) => Math.abs(a.wall - wall) <= Math.abs(b.wall - wall) ? a : b);
        runs.push({ parts, intervals: [...other, [0, visualMs], ...chosen.times.map((ms) => [0, ms])] });
      }
      rows.push({ run, parts, power, scenarios: trials.length,
        wall: minutes(median(trials.map((t) => t.wall))), work: minutes(median(trials.map((t) => t.work))) });
    }
  }
}
assert(rows.length, "No eligible holdout");
if (confidence) {
  console.log("Modeled wall/work minutes including visual. Use 0 extra sync for jobs already including sync.");
  if (hybrid) console.log("No separate dispatcher included. dedicated = runner minutes with one full-duration dispatcher.");
  console.table(rows);
} else {
  console.log("Modeled minutes incl. job overhead and visual. Power 0 = equal, 0.5 = partial, 1 = full.");
  console.table(rows);
  for (const power of [0, 0.5, 1]) {
    const error = errors.map(({ predicted, observed }) => Math.abs(predicted ** power / observed - 1));
    console.log("Power", power, "held-out shards", error.length, "median absolute % error", (100 * median(error)).toFixed(2));
  }

  const summary = [];
  for (const parts of [6, 8, 10, 12]) {
    const group = runs.filter((r) => r.parts === parts);
    const row = { parts };
    for (const power of [0, 0.5, 1]) {
      const subset = rows.filter((r) => r.parts === parts && r.power === power);
      row["wall/work " + power] = ["wall", "work"].map((key) =>
        median(subset.map((r) => r[key])).toFixed(2)).join("/");
    }
    for (const gap of [0, 5, 15]) {
      const peaks = [];
      for (const a of group) for (const b of group) {
        if (a === b && group.length > 1) continue;
        const shifted = b.intervals.map((pair) => pair.map((ms) => ms + gap * 60000));
        peaks.push(peak([...a.intervals, ...shifted]));
      }
      row["peak +" + gap + "m"] = Math.max(...peaks);
    }
    summary.push(row);
  }
  console.log("Median across holdouts. Peak slots for two PRs at full compensation, by matrix start gap.");
  console.table(summary);

  // Count each validated shard once, even if the input includes duplicate artifacts.
  for (const family of ["adventure", "survival"]) {
    const totals = [];
    const perFile = new Map();
    const stages = new Map();
    for (const { source, totals: durations } of samples) {
      const selected = [...durations].filter(([file]) => file.startsWith("tests/e2e/" + family + "-"));
      totals.push(sum(selected.map(([, duration]) => duration)));
      for (const [file, duration] of selected) {
        if (!perFile.has(file)) perFile.set(file, []);
        perFile.get(file).push(duration);
      }
      for (let index = 1; index <= 6; index++) {
        const report = reports.find((r) => r.run === source.run && r.sha === source.sha &&
          r.attempt === source.attempt && r.shard === "production-" + index);
        for (const test of report.tests) {
          if (!perFile.has(test.file)) continue;
          for (const stage of test.stages ?? []) {
            if (!stages.has(stage.name)) stages.set(stage.name, []);
            stages.get(stage.name).push(stage.duration);
          }
        }
      }
    }
    const ranked = [...perFile].map(([file, times]) => ({ file, tests: production.get(file), ms: median(times) }))
      .sort((a, b) => b.ms - a.ms);
    const top = ranked.slice(0, 5);
    console.log(family, "median minutes", minutes(median(totals)), "top five % of summed file medians",
      (100 * sum(top.map((r) => r.ms)) / sum(ranked.map((r) => r.ms))).toFixed(2));
    console.table(top);
    for (const [name, times] of stages) console.log(name, "observations", times.length, "median ms", median(times));
  }
}
