import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { comparePairs, schedule, validate } from "./lib/windows-pairs.mjs";

const ref = JSON.parse(readFileSync(new URL("./perf-baseline.json", import.meta.url), "utf8"));
function fixture(ratios, base = 1) {
  return schedule.map((order, i) => {
    const a = base * [1, 2, 1, 2][i];
    const p95 = { A: a, B: a * ratios[i], S: a * 1.5 };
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
