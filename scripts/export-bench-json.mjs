import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const root = fileURLToPath(new URL("../", import.meta.url));
const suite = "Emberwood optimization stack";
const tool = "customSmallerIsBetter";
const rounds = 9;

function measureJavaScript(directoryRoot) {
  for (const directory of ["src/frontend/dist", "dist"]) {
    const path = join(directoryRoot, directory);
    if (!statSync(path, { throwIfNoEntry: false })?.isDirectory()) continue;
    const sizes = readdirSync(path, { recursive: true, withFileTypes: true })
      .filter((file) => file.isFile() && /\.[cm]?js$/.test(file.name))
      .map((file) => gzipSync(readFileSync(join(file.parentPath, file.name)), { level: 9 }).length);
    if (sizes.length === 0) continue;
    return {
      path,
      metrics: [
        { name: "bundle-max-single-js-gzip", unit: "KB", value: Math.max(...sizes) / 1024 },
        { name: "bundle-total-js-gzip", unit: "KB", value: sizes.reduce((sum, size) => sum + size, 0) / 1024 },
      ],
    };
  }
  throw new Error("No built JavaScript in src/frontend/dist or dist. Run the production build first.");
}

const benchmarks = [
  { script: "scripts/bench-sim.mjs", args: () => ["--no-profile"], prefix: "simulation-tick" },
  { script: "scripts/check-runtime-perf.mjs", args: (path) => [`--dist=${path}`], prefix: "browser-steady-frame" },
];

function findBenchmark(directory) {
  const benchmark = benchmarks.find(({ script }) => statSync(join(directory, script), { throwIfNoEntry: false })?.isFile());
  if (!benchmark) throw new Error("No supported simulation or browser benchmark script was found.");
  return benchmark;
}

function measurePerformance(directory, buildPath, { script, args, prefix }) {
  const report = JSON.parse(execFileSync(process.execPath, ["--expose-gc", script, ...args(buildPath)], {
    cwd: directory,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  }));
  const summary = report.steady ?? report;
  const percentile = Number.isFinite(summary.p95Ms) ? "p95" : "median";
  const value = percentile === "p95" ? summary.p95Ms : summary.medianMs;
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${script} did not report a positive p95Ms or medianMs.`);
  }
  return {
    metric: { name: `${prefix}-${percentile}`, unit: "ms", value },
    workload: JSON.stringify([report.scenario, report.seed, report.ticks, report.warmupTicks]),
  };
}

function git(directory, ...args) {
  return execFileSync("git", args, { cwd: directory, encoding: "utf8" }).trimEnd();
}

function writeReference(output, directory, benches) {
  const [id, tree_id, timestamp, name, email, committerName, committerEmail, message] = git(
    directory, "show", "-s", "--format=%H%x00%T%x00%cI%x00%an%x00%ae%x00%cn%x00%ce%x00%B", "HEAD",
  ).split("\0");
  const repoUrl = git(directory, "remote", "get-url", "origin").replace(/\.git$/, "");
  const date = Date.now();
  const commit = {
    id, tree_id, timestamp, message, distinct: true, url: `${repoUrl}/commit/${id}`,
    author: { name, email },
    committer: { name: committerName, email: committerEmail },
  };
  writeFileSync(output, JSON.stringify({ lastUpdate: date, repoUrl, entries: { [suite]: [{ commit, date, tool, benches }] } }, null, 2));
}

const [referencePath, referenceOutput] = process.argv.slice(2);
if (Boolean(referencePath) !== Boolean(referenceOutput) || process.argv.length > 4) {
  throw new Error("Usage: node scripts/export-bench-json.mjs [reference-root reference-output.json]");
}
const build = measureJavaScript(root);
const benchmark = findBenchmark(root);
const measure = () => measurePerformance(root, build.path, benchmark);
let metric;
if (referencePath) {
  const directory = resolve(referencePath);
  const referenceBuild = measureJavaScript(directory);
  if (findBenchmark(directory) !== benchmark) throw new Error("Reference and candidate use different benchmark scripts.");
  const measureReference = () => measurePerformance(directory, referenceBuild.path, benchmark);
  const pairs = [];
  for (let i = 0; i < rounds; i++) {
    const first = i % 2 === 0;
    const a = first ? measureReference() : measure();
    const b = first ? measure() : measureReference();
    const [reference, candidate] = first ? [a, b] : [b, a];
    if (candidate.metric.name !== reference.metric.name || candidate.workload !== reference.workload) {
      throw new Error("Reference and candidate produced different benchmark workloads or statistics.");
    }
    const ratio = candidate.metric.value / reference.metric.value;
    pairs.push({ reference: reference.metric, candidate: candidate.metric, ratio });
    console.error(`Benchmark pair ${i + 1} of ${rounds}: ${reference.metric.value.toFixed(6)} -> ${candidate.metric.value.toFixed(6)} ms (${ratio.toFixed(4)}x)`);
  }
  // Pick the median paired ratio without mixing measurements from different pairs.
  const median = pairs.sort((a, b) => a.ratio - b.ratio)[rounds >> 1];
  writeReference(referenceOutput, directory, [...referenceBuild.metrics, median.reference]);
  metric = median.candidate;
} else {
  metric = measure().metric;
}
console.log(JSON.stringify([...build.metrics, metric], null, 2));
