import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { discover, planBrowserMatrix } from "../../plan-browser-matrix.mjs";
import { balance, collect, readReports, train } from "./history.mjs";
import { candidate } from "./run-plan.mjs";

// Two entries per line keep the checked-in, sorted file map compact and diffable.
export function serializeWeights({ weights, ...metadata }) {
  const entries = Object.entries(weights).map(([file, ms]) => JSON.stringify(file) + ": " + ms);
  const lines = [];
  for (let i = 0; i < entries.length; i += 2) lines.push("    " + entries.slice(i, i + 2).join(", "));
  const header = JSON.stringify(metadata, null, 2).slice(0, -2);
  return header + ',\n  "weights": {\n' + lines.join(",\n") + "\n  }\n}\n";
}

function nativeGroups(parts) {
  const groups = [];
  let production;
  let all;
  let visual;
  planBrowserMatrix(parts, (target, shard) => {
    const args = shard ? ["--shard=" + shard] : target === "production" ? [] : ["--update-snapshots=none"];
    const rows = discover(target, args);
    if (shard) groups.push([...new Set(rows.map((row) => row.file))]);
    else if (target === "production") {
      all = rows;
      production = new Map([...Map.groupBy(rows, (row) => row.file)].map(([file, tests]) => [file, tests.length]));
    } else visual = rows.length;
    return rows.map((row) => row.id);
  });
  assert.equal(groups.flat().length, production.size, "Native plan split a file");
  return { all, groups, counts: { production, visual } };
}

function metrics(groups, totals, offsets) {
  const times = groups.map((files, i) => files.reduce((sum, file) => sum + totals.get(file), offsets[i]));
  const mean = times.reduce((a, b) => a + b) / times.length;
  const slowest = Math.max(...times);
  const seconds = (ms) => +(ms / 1000).toFixed(2);
  return { max: seconds(slowest), mean: seconds(mean), gap: seconds(slowest - mean) };
}

export function replay(samples, groups) {
  const parts = groups.length;
  const rows = [];
  for (const sample of samples) {
    const { source, totals, offsets } = sample;
    const data = train(samples, parts, source.start);
    const base = { run: source.run, prior: data.sources.length };
    if (base.prior < 2) {
      rows.push({ ...base, plan: "native fallback" });
      continue;
    }
    const { bins, missing } = balance(groups.flat(), parts, data, source.start);
    for (const [plan, selection] of [["native", groups], ["balanced", bins.map((bin) => bin.files)]]) {
      for (const scenario of ["simultaneous", "recorded offsets"]) {
        const starts = scenario === "simultaneous" ? offsets.map(() => 0) : offsets;
        rows.push({ ...base, scenario, plan, ...metrics(selection, totals, starts), missing });
      }
    }
  }
  return rows;
}

// Offline coverage exercise only. Demo samples never become workflow inputs or saved weights.
function demo(groups, now) {
  const parts = groups.length;
  return [1, 2, 3].map((n) => {
    const start = now - (4 - n) * 3600000;
    const source = { run: String(n), sha: "0".repeat(40), attempt: 1, start };
    const totals = new Map(groups.flat().map((file, i) => [file, (1 + (i * 31) % 59) * 1000 + n]));
    return { source, parts, totals, end: start + 1800000, offsets: groups.map((_, i) => i * 1000) };
  });
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [, , count, directory, output] = process.argv;
  const parts = Number(count);
  assert([6, 12].includes(parts) && directory, "Usage: run-replay.mjs 6|12 history-dir [weights.json]");
  const synthetic = directory === "--demo";
  if (synthetic) {
    assert(!output, "Demo weights cannot be exported");
    console.log("Synthetic demo only. Timings and start offsets are simulated.");
  }
  const { all, groups, counts } = nativeGroups(parts);
  const samples = synthetic ? demo(groups, Date.now()) : collect(readReports(directory, parts), parts, counts);
  console.log("Holdout estimates in seconds (gap = max minus mean). Missing is the fraction of imputed files.");
  console.table(replay(samples, groups));
  const data = train(samples, parts, Date.now());
  console.log("Complete samples:", samples.length, "Currently eligible:", data.sources.length);
  if (synthetic) {
    const { bins } = balance(groups.flat(), parts, data);
    console.table(candidate(parts, all, bins).include);
  }
  if (output) {
    balance(groups.flat(), parts, data);
    writeFileSync(output, serializeWeights(data));
  }
}
