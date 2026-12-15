import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { balance, collect, profile, train } from "../scripts/ci/balancing/history.mjs";
import { assertExecution, candidate } from "../scripts/ci/balancing/run-plan.mjs";
import { replay, serializeWeights } from "../scripts/ci/balancing/run-replay.mjs";

const files = Array.from({ length: 6 }, (_, i) => "tests/e2e/" + i + "/same.smoke.spec.ts");
const counts = { production: new Map(files.map((file) => [file, 2])), visual: 2 };
const now = 1800000000000;

function run(n, attempt = 1) {
  return [...files, "tests/e2e/opt-stack-snapshots.spec.ts"].map((file, i) => ({
    version: 1, run: String(n), attempt, sha: "a".repeat(40),
    shard: i === 6 ? "visual-snapshots" : "production-" + (i + 1),
    runner: { os: "linux", arch: "x64", cores: 4 },
    expected: 2, status: "passed", start: now - 1000000 + n * 10000 + i * 10, duration: 1000,
    tests: [1, 2].map((j) => ({
      file, id: "timing-" + i + "-" + j, status: "passed", retry: 0, duration: j * n,
    })),
  }));
}

function samples(reports) {
  return collect(reports, 6, counts, () => {});
}

test("timing v1 deduplicates exact copies and keeps attempts separate", () => {
  const rows = samples([...run(2), ...run(2), ...run(2, 2).slice(2), ...run(1)]);
  assert.deepEqual(rows.map((row) => row.source.run), ["1", "2"]);
  assert.equal(rows[0].totals.get(files[0]), 3);
  assert.equal(train(rows, 6, now).weights[files[0]], 4.5);
  assert.equal(train(rows, 12, now).sources.length, 0);
  assert.equal(samples([...run(1).slice(0, 2), ...run(1, 2).slice(2)]).length, 0);
});

test("incomplete, corrupt, incompatible and conflicted histories are excluded", () => {
  for (const change of [
    (r) => r.pop(),
    (r) => r.shift(),
    (r) => r.push({ ...r[0], duration: 1111 }),
    (r) => { r[0].shard = "production-7"; },
    (r) => { r[0].shard = "production-0"; },
    (r) => { r[0].runner.cores = 2; },
    (r) => { r[0].version = 2; },
    (r) => { r[0].status = "failed"; },
    (r) => { r[0].tests[0].status = "skipped"; },
    (r) => { r[0].tests[0].id = r[2].tests[1].id; },
    (r) => { r[0].tests[0].duration = -1; },
    (r) => { r[0].expected = 1; r[0].tests.pop(); },
    (r) => { r[0].tests[0].file = files[1]; },
    (r) => { r[0].sha = "b".repeat(40); },
  ]) {
    const reports = run(1);
    change(reports);
    assert.equal(samples(reports).length, 0, String(change));
  }
});

test("last 20 completed samples determine weights, excluding running or future jobs", () => {
  const history = samples(Array.from({ length: 22 }, (_, i) => run(22 - i)).flat());
  const data = train(history, 6, now);
  assert.deepEqual(JSON.parse(serializeWeights(data)), data);
  assert.equal(data.sources.length, 20);
  assert.equal(data.weights[files[0]], 37.5);
  assert.equal(train(history, 6, history[2].source.start + 500).sources.length, 2);
  const rows = replay(history.slice(0, 3), files.map((file) => [file]));
  assert.deepEqual(rows.map((r) => r.prior), [0, 1, 2, 2, 2, 2]);
  assert.equal(rows[2].max, 0.01);
  assert.equal(rows[3].max, 0.06);
});

test("empty, old, malformed and wrong-cohort weight sets cannot drive a candidate", () => {
  const data = train(samples([...run(1), ...run(2)]), 6, now);
  for (const update of [
    { sources: [] }, { sources: data.sources.slice(0, 1) }, { sources: [...data.sources, data.sources[0]] },
    { profile: profile + "-other" }, { parts: 12 }, { weights: {} }, { weights: { [files[0]]: NaN } },
  ]) assert.throws(() => balance(files, 6, { ...data, ...update }, now));
  assert.throws(() => balance(files, 6, data, now + 31 * 86400000), /Stale/);
});

test("longest file first is deterministic with same basenames, ties and new files", () => {
  const data = train(samples([...run(1), ...run(2)]), 6, now);
  data.weights[files[3]] = 1e6;
  const input = [...files, "tests/e2e/new.smoke.spec.ts"];
  const plan = balance(input, 6, data, now);
  assert.deepEqual(plan, balance(input.reverse(), 6, data, now));
  assert.deepEqual(plan.bins[0], { files: [files[3]], ms: 1e6 });
  assert.deepEqual(plan.bins[1], { files: [files[0], "tests/e2e/new.smoke.spec.ts"], ms: 9 });
  assert.equal(plan.missing.toFixed(3), "0.143");
});

test("files are selected once, and an equal-sized substitution fails before or after execution", (t) => {
  const dir = mkdtempSync(join(tmpdir(), "ci-selection-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const rows = files.map((file, i) => ({ file, id: "spec-" + i + "/project" }));
  const bins = files.map((file) => ({ files: [file] }));
  const matrix = candidate(6, rows, bins, (target, [arg]) => {
    if (target === "visual-snapshots") return [{ id: "visual" }];
    assert.match(arg, /^--test-list=/);
    const file = readFileSync(arg.slice("--test-list=".length), "utf8").trim();
    return rows.filter((row) => row.file === "tests/e2e/" + file);
  }, dir);
  assert.equal(matrix.include[0].shard, "");
  const { digest } = matrix.include[0];
  const report = { config: { rootDir: resolve("tests/e2e") },
    specs: [{ id: "spec-0", file: "0/same.smoke.spec.ts", tests: [{ projectId: "project", results: [{ status: "passed", retry: 0 }] }] }] };
  assertExecution(report, digest);
  const result = report.specs[0].tests[0].results[0];
  result.status = "skipped";
  assert.throws(() => assertExecution(report, digest), /skipped/);
  result.status = "passed";
  report.specs[0].id = "other";
  assert.throws(() => assertExecution(report, digest), /Execution differs/);
  assert.throws(() => candidate(6, rows, bins, (target) =>
    target === "production" ? [rows[2]] : [{ id: "visual" }], dir), /Selection differs/);
});
