// Isolated experiment only. The official --check invocation remains unchanged.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync, unlinkSync, writeFileSync } from "node:fs";
import { cpus, release } from "node:os";
import { join } from "node:path";
import { absoluteMonitor, calibrate, classify, verifyControls, comparePairs, limit, schedule, validate } from "./lib/windows-pairs.mjs";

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
assert.equal(baseSha, process.env.BENCH_ANCHOR, "wrong fixed reference");
git(candidate, "merge-base", "--is-ancestor", baseSha, headSha);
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
const controls = { L: 0.12, H: 0.20, S: 0, N: 0.14 };
const probes = { L: [], H: [], S: [], N: [] };
const injected = source.replace(marker, `const elapsed = performance.now() - begin;
      const until = performance.now() + (fraction ? elapsed * fraction : 0.35);
      while (performance.now() < until) { /* synthetic CPU work */ }
      ${marker}
      pre[i - 1] = elapsed;`)
  .replace("const samples = new Float64Array(tickCount);", `const fraction = Number(process.env.BENCH_SPIN);
const pre = new Float64Array(tickCount);
const samples = new Float64Array(tickCount);`)
  // summarize sorts samples in place. Preserve tick alignment before that sort.
  .replace("const metrics = summarize(samples);", `const post = Array.from(samples);
const metrics = summarize(samples);`)
  .replace("const report = {", "const report = { pre: Array.from(pre), post,");

function sample(label, index) {
  const cwd = label === "A" ? base : candidate;
  const file = Object.hasOwn(controls, label) ? slow : entry;
  const fraction = label === "N" && (index === 1 || index === 2) ? 0.16 : controls[label];
  const raw = execFileSync(process.execPath, ["--expose-gc", file, "--legacy", "--no-profile"], {
    cwd, env: { ...process.env, BENCH_SPIN: String(fraction ?? 0) },
    encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], timeout: 30_000,
  });
  const report = JSON.parse(raw);
  validate(report, reference, runtime);
  const { avgMs, p95Ms, p99Ms, maxMs } = report;
  if (file === slow) {
    const observed = calibrate(report.pre, report.post, reference.ticks, p95Ms);
    probes[label].push({ round: index + 1, fraction, ...observed });
  }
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
  const low = comparePairs(rounds, "L");
  const high = comparePairs(rounds, "H");
  const near = comparePairs(rounds, "N");
  const local = Object.fromEntries(Object.entries(probes).map(([key, values]) =>
    [key, classify(values.map((x) => x.ratio))]));
  const absolute = absoluteMonitor(rounds, fixedMs);
  const elapsedSec = (performance.now() - start) / 1000;
  const record = { baseSha, headSha, runtime, image: process.env.ImageVersion, os: release(),
    scenario: reference.scenario, digest: reference.coverage.digest,
    paired, positive, low, high, near, probes, local, absolute, elapsedSec, rounds };
  console.log(JSON.stringify(record));
  writeFileSync("windows-trend.json", JSON.stringify(record, null, 2));
  if (absolute.B.over) console.warn("::warning::Candidate exceeded the historical P95 in " +
    absolute.B.over + "/4 samples. Review the absolute trend separately.");
  verifyControls(local, { L: low, H: high, S: positive, N: near });
  assert.equal(paired.result, "within-budget", "candidate slower or result inconclusive");
} finally {
  unlinkSync(slow);
}
