import assert from "node:assert/strict";

// Temporary development budget, independent of the historical reference machine.
const ADVENTURE_TICK_P95_BUDGET_MS = 2.0;

export function checkSimulationBudget(report, baseline) {
  assert.equal(report.scenario, baseline.scenario);
  assert.equal(report.ticks, baseline.ticks);
  assert.equal(report.warmupTicks, baseline.warmupTicks);
  assert.equal(report.seed, baseline.seed);
  assert.deepEqual(report.coverage, baseline.coverage);
  assert.ok(Number.isFinite(baseline.p95Ms) && baseline.p95Ms > 0);

  const { p95Ms } = report;
  const limitMs = ADVENTURE_TICK_P95_BUDGET_MS;
  return {
    baselineMs: baseline.p95Ms,
    limitMs,
    passed: Number.isFinite(p95Ms) && p95Ms > 0 && p95Ms <= limitMs,
  };
}
