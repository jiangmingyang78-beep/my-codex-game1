import assert from "node:assert/strict";

// Balanced positions for baseline, candidate, low and high controls.
// The original strong control alternates ends.
export const schedule = ["ABHLS", "SBLAH", "LHBAS", "SHALB"];
export const limit = 1.15;

function median(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return (sorted[1] + sorted[2]) / 2;
}

export function validate(report, reference, runtime) {
  for (const key of ["scenario", "seed", "ticks", "warmupTicks"]) {
    assert.equal(report[key], reference[key], key);
  }
  assert.equal(report.coverage.executed, reference.ticks);
  assert.deepEqual(report.coverage, reference.coverage, "simulation evidence changed");
  assert.deepEqual(report.runtime, runtime, "runner changed");
  for (const key of ["avgMs", "p95Ms", "p99Ms", "maxMs"]) {
    assert.ok(Number.isFinite(report[key]) && report[key] > 0, key);
  }
  assert.ok(report.p95Ms <= report.p99Ms && report.p99Ms <= report.maxMs);
}

// Never pool ticks from different processes. A 2:2 split requires investigation.
export function comparePairs(rounds, side) {
  assert.ok(["B", "S", "L", "H"].includes(side));
  assert.equal(rounds.length, schedule.length);
  const ratios = Array.from(rounds, (round, i) => {
    assert.equal(Object.keys(round).join(""), schedule[i], "missing or reordered run");
    for (const value of Object.values(round)) assert.ok(Number.isFinite(value) && value > 0);
    const ratio = round[side] / round.A;
    assert.ok(Number.isFinite(ratio) && ratio > 0);
    return ratio;
  });
  const center = median(ratios);
  const above = ratios.filter((ratio) => ratio > limit).length;
  const mad = median(ratios.map((r) => Math.abs(r - center)));
  const vote = above === 2 ? "inconclusive" : above > 2 ? "regression" : "within-budget";
  // A sensitivity check, not a confidence interval. Never promote a split to a pass.
  const uncertain = mad > 0 && Math.abs(center - limit) <= mad;
  return {
    ratios, median: center, mad, vote,
    min: Math.min(...ratios), max: Math.max(...ratios), above, limit,
    result: uncertain ? "inconclusive" : vote,
  };
}

export function absoluteMonitor(rounds, fixedMs) {
  assert.ok(Number.isFinite(fixedMs) && fixedMs > 0);
  assert.equal(rounds.length, schedule.length);
  const summary = {};
  for (const key of ["A", "B"]) {
    const values = Array.from(rounds, (r) => r[key]);
    assert.ok(values.every((ms) => Number.isFinite(ms) && ms > 0));
    summary[key] = { medianMs: median(values), over: values.filter((ms) => ms > fixedMs).length };
  }
  return { fixedMs, ...summary };
}
