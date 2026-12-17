import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { absoluteMonitor, calibrate, classify, verifyControls, comparePairs, schedule, validate } from "./lib/windows-pairs.mjs";

const ref = JSON.parse(readFileSync(new URL("./perf-baseline.json", import.meta.url), "utf8"));
function fixture(ratios, base = 1) {
  return schedule.map((order, i) => {
    const a = base * [1, 2, 1, 2][i];
    const p95 = { N: a * (i === 1 || i === 2 ? 1.16 : 1.14), A: a, B: a * ratios[i], S: a * 1.5, L: a * 1.12, H: a * 1.20 };
    return Object.fromEntries([...order].map((key) => [key, p95[key]]));
  });
}

test("common runner speed cancels and one noisy pair stays visible", () => {
  for (const base of [0.1911, 0.278, 0.5186]) {
    const result = comparePairs(fixture([1, 1.01, 0.99, 1.6], base), "B");
    assert.equal(result.result, "within-budget");
    assert.equal(result.above, 1);
    assert.ok(result.mad > 0);
  }
});

test("preserve the inclusive 15% target and detect a sustained slowdown", () => {
  assert.equal(comparePairs(fixture(Array(4).fill(1.15)), "B").result, "within-budget");
  const rounds = fixture([1.16, 1.17, 1.18, 0.98]);
  assert.equal(comparePairs(rounds, "B").result, "regression");
  assert.equal(comparePairs(rounds, "S").result, "regression");
  assert.equal(comparePairs(fixture([1, 1, 1.3, 1.3]), "B").result, "inconclusive");
});

test("missing, reordered and invalid measurements cannot pass", () => {
  const rows = fixture([1, 1, 1, 1]);
  assert.throws(() => comparePairs(rows.slice(1), "B"));
  assert.throws(() => comparePairs([...rows].reverse(), "B"));
  for (const bad of [0, NaN, Infinity, -1, undefined]) {
    rows[1].B = bad;
    assert.throws(() => comparePairs(rows, "B"));
  }
  delete rows[1].B;
  assert.throws(() => comparePairs(rows, "B"));
});

test("reject workload, runtime, coverage or digest mismatches", () => {
  validate(ref, ref, ref.runtime);
  for (const key of ["scenario", "ticks", "warmupTicks", "seed", "p95Ms"]) {
    assert.throws(() => validate({ ...ref, [key]: null }, ref, ref.runtime));
  }
  for (const key of ["digest", "executed", "blizzardTicks"]) {
    const coverage = { ...ref.coverage, [key]: null };
    assert.throws(() => validate({ ...ref, coverage }, ref, ref.runtime));
  }
  assert.throws(() => validate(ref, ref, { ...ref.runtime, cpu: "other" }));
});

test("each comparison occupies all four positions and runs on both sides of A", () => {
  const orders = schedule.map((s) => s.replace(/[SN]/g, ""));
  for (const key of "ABLH") {
    assert.deepEqual(orders.map((s) => s.indexOf(key)).sort(), [0, 1, 2, 3]);
    if (key !== "A") assert.equal(orders.filter((s) => s.indexOf(key) < s.indexOf("A")).length, 2);
  }
});

test("noise spanning the threshold cannot produce a green vote", () => {
  for (const ratios of [[1.08, 1.12, 1.14, 1.20], [1.1, 1.16, 1.18, 1.25]]) {
    assert.equal(comparePairs(fixture(ratios), "B").result, "inconclusive");
  }
  const rows = fixture([1, 1, 1, 1]);
  assert.equal(comparePairs(rows, "L").result, "within-budget");
  assert.equal(comparePairs(rows, "H").result, "regression");
});

test("absolute breaches remain visible when common hardware speed cancels", () => {
  const rows = fixture([1, 1, 1, 1], 0.5186);
  const trend = absoluteMonitor(rows, ref.p95Ms * 1.15);
  assert.equal(trend.A.over, 4);
  assert.equal(trend.B.over, 4);
  assert.equal(comparePairs(rows, "B").result, "within-budget");
  assert.throws(() => absoluteMonitor(rows.slice(1), 0.47288));
});

test("measure changes per tick before ranking each distribution independently", () => {
  const pre = [4, 1, 2, 3];
  const post = [5, 2, 6, 4];
  assert.deepEqual(calibrate(pre, post, 4, 6),
    { pre: 4, post: 6, ratio: 1.5, deltaP95: 4, deltaMean: 1.75 });
  for (const bad of [[], [1, 2, 6, 4], [5, NaN, 6, 4], [5, Infinity, 6, 4]]) {
    assert.throws(() => calibrate(pre, bad, 4, 6));
  }
  assert.throws(() => calibrate(pre, post, 4, 5));
});

test("calibration cannot substitute for independent detection", () => {
  const rows = fixture([1, 1, 1, 1]);
  const checks = Object.fromEntries(["L", "N", "H", "S"].map((key) => [key, comparePairs(rows, key)]));
  verifyControls(checks, checks);
  for (const key of ["H", "N", "S"]) {
    assert.throws(() => verifyControls(checks, { ...checks, [key]: checks.L }));
  }
  assert.throws(() => verifyControls({ ...checks, N: classify([1, 1.3, 1.3, 1]) }, checks));
  assert.throws(() => classify([1, 1, 1, NaN]));
});
