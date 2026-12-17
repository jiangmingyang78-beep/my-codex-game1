import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { checkSimulationBudget } from "./lib/simulation-budget.mjs";

const baseline = JSON.parse(readFileSync(new URL("./perf-baseline.json", import.meta.url), "utf8"));
const check = (changes) => checkSimulationBudget({ ...baseline, ...changes }, baseline);

test("historical Windows measurement fits the development budget", () => {
  assert.deepEqual(check({ p95Ms: 0.5186 }), { baselineMs: 0.4112, limitMs: 2, passed: true });
});

test("the P95 ceiling is inclusive without rounding", () => {
  assert.equal(check({ p95Ms: 2 }).passed, true);
  assert.equal(check({ p95Ms: 2.0000001 }).passed, false);
});

test("invalid or missing P95 fails", () => {
  for (const p95Ms of [undefined, null, NaN, Infinity, -Infinity, -1, 0, "1"]) {
    assert.equal(check({ p95Ms }).passed, false, String(p95Ms));
  }
});

test("a fast result cannot hide workload, coverage or digest changes", () => {
  for (const changes of [
    { scenario: "other" }, { seed: 43 }, { ticks: 3599 }, { warmupTicks: 0 },
    { coverage: { ...baseline.coverage, executed: 3599 } },
    { coverage: { ...baseline.coverage, digest: "different" } },
  ]) {
    assert.throws(() => check(changes), assert.AssertionError);
  }
});
