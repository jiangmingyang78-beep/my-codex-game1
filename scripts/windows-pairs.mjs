// Isolated experiment only. The official --check invocation remains unchanged.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync, unlinkSync, writeFileSync } from "node:fs";
import { cpus, release } from "node:os";
import { join } from "node:path";
import { comparePairs, limit, schedule, validate } from "./lib/windows-pairs.mjs";

const start = performance.now();
const candidate = realpathSync(process.cwd());
const base = realpathSync(process.argv[2]);
assert.notEqual(base, candidate);
const read = (root, path) => readFileSync(join(root, path), "utf8");
const entry = "scripts/bench-sim.mjs";
const baseline = "scripts/perf-baseline.json";
for (const path of [entry, baseline, "scripts/lib/bench-scenario.ts", "scripts/lib/node-bundle.mjs"]) {
  assert.ok(read(base, path) === read(candidate, path), "different benchmark input: " + path);
}
const reference = JSON.parse(read(base, baseline));
const runtime = { node: process.version, platform: process.platform, arch: process.arch, cpu: cpus()[0].model };
const fixedMs = reference.p95Ms * limit;
assert.ok(Number.isFinite(fixedMs) && fixedMs > 0);
const git = (cwd, ...args) => execFileSync("git", args, { cwd, encoding: "utf8" }).trim();
const baseSha = git(base, "rev-parse", "HEAD");
const headSha = git(candidate, "rev-parse", "HEAD");
assert.equal(git(candidate, "rev-parse", "HEAD^"), baseSha, "expected the single experiment commit");
assert.equal(git(base, "rev-parse", "HEAD:pnpm-lock.yaml"),
  git(candidate, "rev-parse", "HEAD:pnpm-lock.yaml"), "dependency lock changed");
console.log(JSON.stringify({ baseSha, headSha, runtime, os: release(), image: process.env.ImageVersion,
  scenario: reference.scenario, seed: reference.seed, ticks: reference.ticks,
  warmup: reference.warmupTicks, digest: reference.coverage.digest, fixedMs, schedule }));

// Inject work only in a disposable benchmark copy, inside the timed section.
// No simulation source, checked-in benchmark or production artifact is edited.
const source = read(candidate, entry);
const marker = "samples[i - 1] = performance.now() - begin;";
assert.equal(source.split(marker).length, 2);
const slow = "scripts/.bench-positive-" + process.pid + ".mjs";
const injected = source.replace(marker, `const until = performance.now() + 0.35;
      while (performance.now() < until) { /* synthetic CPU work */ }
      ${marker}`);

function sample(label, index) {
  const cwd = label === "A" ? base : candidate;
  const file = label === "S" ? slow : entry;
  const raw = execFileSync(process.execPath, ["--expose-gc", file, "--legacy", "--no-profile"], {
    cwd, encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], timeout: 30_000,
  });
  const report = JSON.parse(raw);
  validate(report, reference, runtime);
  const { avgMs, p95Ms, p99Ms, maxMs } = report;
  console.log(JSON.stringify({ round: index + 1, label, avgMs, p95Ms, p99Ms, maxMs,
    overFixed: p95Ms > fixedMs, digest: report.coverage.digest }));
  return p95Ms;
}

writeFileSync(slow, injected, { flag: "wx" });
try {
  const rounds = schedule.map((order, i) =>
    Object.fromEntries([...order].map((label) => [label, sample(label, i)])));
  const paired = comparePairs(rounds, "B");
  const positive = comparePairs(rounds, "S");
  console.log(JSON.stringify({ paired, positive, elapsedSec: (performance.now() - start) / 1000 }));
  assert.equal(positive.result, "regression", "missed positive control");
  assert.equal(paired.result, "within-budget", "candidate slower or result inconclusive");
} finally {
  unlinkSync(slow);
}
