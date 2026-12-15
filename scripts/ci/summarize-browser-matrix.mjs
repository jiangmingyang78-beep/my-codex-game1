import { appendFileSync, readdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

function percentile(values, p) {
  if (!values.length) return "—";
  const sorted = [...values].sort((a, b) => a - b);
  return (sorted[Math.ceil(sorted.length * p) - 1] / 1000).toFixed(1);
}

export function summarize(matrix, reports, run, sha) {
  const lines = [
    "## Browser test timings",
    "Seconds, excluding runner setup. Each row uses its latest available attempt.",
    "",
    "| Shard | Attempt | Passed / planned | Wall | P50 | P95 | P99 | Cores |",
    "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
  ];
  const production = [];
  const files = new Map();
  for (const { id, count, target } of matrix.include) {
    const report = reports.filter((r) => r.version === 1 && r.shard === id && r.run === run && r.sha === sha)
      .sort((a, b) => b.attempt - a.attempt)[0];
    if (!report) {
      lines.push("| " + id + " | — | No report | — | — | — | — | — |");
      continue;
    }
    const tests = report.tests;
    const times = tests.map((t) => t.duration);
    const passed = tests.filter((t) => t.status === "passed").length;
    lines.push("| " + [id, report.attempt, passed + " / " + count, (report.duration / 1000).toFixed(1),
      ...[0.5, 0.95, 0.99].map((p) => percentile(times, p)), report.runner.cores].join(" | ") + " |");
    if (target !== "production") continue;
    production.push(report);
    for (const t of tests) files.set(t.file, (files.get(t.file) ?? 0) + t.duration);
  }
  const walls = production.map((r) => r.duration);
  if (walls.length) {
    const starts = production.map((r) => r.start);
    lines.push("", "Production shard range: " + (Math.min(...walls) / 1000).toFixed(1) + "–" +
      (Math.max(...walls) / 1000).toFixed(1) + " s.");
    if (new Set(production.map((r) => r.attempt)).size === 1) {
      lines.push("Test start spread: " + ((Math.max(...starts) - Math.min(...starts)) / 1000).toFixed(1) + " s.");
    }
    lines.push("", "### Slowest production files");
    for (const [file, ms] of [...files].sort((a, b) => b[1] - a[1]).slice(0, 8)) {
      lines.push("- " + file.replace(/[^a-zA-Z0-9./_-]/g, "_") + " (" + (ms / 1000).toFixed(1) + " s)");
    }
  }
  return lines.join("\n") + "\n";
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const { MATRIX, GITHUB_RUN_ID, GITHUB_SHA, GITHUB_STEP_SUMMARY } = process.env;
  const reports = readdirSync("ci-timings").filter((file) => file.endsWith(".json"))
    .map((file) => JSON.parse(readFileSync("ci-timings/" + file, "utf8")));
  appendFileSync(GITHUB_STEP_SUMMARY, summarize(JSON.parse(MATRIX), reports, GITHUB_RUN_ID, GITHUB_SHA));
}
