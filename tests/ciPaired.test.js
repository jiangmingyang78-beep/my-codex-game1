import assert from "node:assert/strict";
import test from "node:test";
import {
  cohort,
  digest,
  observeJobs,
  pair,
  previousCohort,
  score,
} from "../scripts/ci/balancing/paired.mjs";

function sample() {
  const run = {
    id: 1,
    head_sha: "abc",
    event: "workflow_dispatch",
    head_branch: "main",
    run_attempt: 1,
    conclusion: "success",
    path: ".github/workflows/ci-e2e.yml",
  };
  const jobs = [],
    artifacts = [];
  function job(name) {
    jobs.push({
      name,
      id: jobs.length + 1,
      run_id: 1,
      head_sha: "abc",
      conclusion: "success",
      started_at: new Date(10000).toISOString(),
      completed_at: new Date(20000).toISOString(),
    });
  }
  function artifact(name) {
    artifacts.push({ name, id: artifacts.length + 1, workflow_run: { id: 1 } });
  }
  job("plan");
  jobs[0].completed_at = new Date(9000).toISOString();
  artifact("standalone-game-1");
  artifact("shard-plan-1");
  const tests = Array.from({ length: 8 }, (_, i) => ({
    id: String(i),
    file: "tests/e2e/" + (i > 5 ? "opt-stack-snapshots.spec.ts" : i + ".smoke.spec.ts"),
    status: "passed",
    retry: 0,
    duration: 1,
  }));
  const expected = {
    sha: "abc",
    count: 6,
    production: digest(tests.slice(0, 6).map((t) => t.id)),
    visual: digest(["6", "7"]),
  };
  function arm(control) {
    return Array.from({ length: control ? 6 : 7 }, (_, i) => {
      const shard = i === 6 ? "visual-snapshots" : "production-" + (i + 1);
      const chosen = i === 6 ? tests.slice(6) : [tests[control ? 5 - i : i]];
      job(shard + " (" + chosen.length + " tests)" + (control ? " native control" : ""));
      artifact((control ? "control-" : "") + "timing-" + shard + "-1");
      return {
        run: "1",
        sha: "abc",
        attempt: 1,
        version: 1,
        shard,
        runner: { os: "linux", arch: "x64", cores: 4 },
        start: 11000,
        duration: 2000,
        status: "passed",
        expected: chosen.length,
        tests: structuredClone(chosen),
      };
    });
  }
  return [{ run, jobs, artifacts, native: arm(true), balanced: arm(false) }, expected];
}

test("REST job windows include setup, exclude wait and count visual only once", () => {
  const p = pair(...sample());
  assert.equal(p.native.max, 10);
  assert.equal(p.balanced.sum, 60);
  assert.equal(p.native.details[0].wait, 1);
});
test("Fail closed on native fallback, changed IDs, mixed attempts, failed jobs or missing build", () => {
  for (const change of [
    (d) => d.jobs.pop(),
    (d) => d.native.pop(),
    (d) => d.artifacts.shift(),
    (d) => d.balanced.pop(),
    (d) => (d.native[0].sha = "other"),
    (d) => d.native[0].attempt++,
    (d) => (d.jobs[1].conclusion = "failure"),
    (d) => (d.native[0].tests[0].id = "alien"),
    (d) => d.balanced[1].tests[0].retry++,
    (d) => (d.native[0].tests[0].file = d.native[1].tests[0].file),
    (d) => (d.jobs[1].started_at = "unknown"),
    (d) => (d.run.event = "schedule"),
  ]) {
    const [input, expected] = sample();
    change(input);
    assert.throws(() => pair(input, expected));
  }
});
test("Require ten distinct pairs and both inclusive median thresholds", () => {
  const rows = Array.from({ length: 10 }, (_, i) => ({
    id: i,
    build: i + 11,
    native: { max: 100, sum: 400 },
    balanced: { max: 90, sum: 420 },
  }));
  assert(!score(rows.slice(1)).pass);
  assert(score(rows).pass);
  assert.throws(() => score([...rows, rows[0]]));
  rows[0].balanced.max = 500;
  assert(score(rows).pass);
  for (const r of rows.slice(1, 5)) r.balanced.max = 91;
  assert(!score(rows).pass);
  for (const r of rows) r.balanced = { max: 80, sum: 421 };
  assert(!score(rows).pass);
});

test("The new main inventory keeps visual IDs and separates the old #18 batch", () => {
  assert.equal(cohort.count, 1056);
  assert.equal(previousCohort.count, 1048);
  assert.equal(cohort.visual, previousCohort.visual);
  assert.notEqual(cohort.production, previousCohort.production);
  const [input] = sample();
  input.run.head_sha = previousCohort.sha;
  assert.throws(() => pair(input), /Wrong workflow/);
});

test("Failed observations are measured but cannot authorize rollout", () => {
  const rows = Array.from({ length: 10 }, (_, i) => {
    const [{ run, jobs, artifacts }] = sample();
    run.head_sha = cohort.sha;
    run.conclusion = "failure";
    for (const j of jobs) {
      j.head_sha = cohort.sha;
      if (j.name.endsWith(" native control")) {
        j.conclusion = "failure";
        j.completed_at = new Date(30000).toISOString();
      }
    }
    const row = observeJobs(run, jobs, artifacts);
    assert.equal(row.native.max, 20);
    assert.equal(row.balanced.sum, 60);
    assert.throws(() => observeJobs(run, jobs.slice(0, -2), artifacts));
    return { ...row, id: i + 1, build: i + 1 };
  });
  assert.equal(score(rows).max.changePct, -50);
  assert.equal(score(rows).pass, false);
});
