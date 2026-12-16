import assert from "node:assert/strict";
import { createHash } from "node:crypto";

// Reporter v1 IDs only. Never compare these with Playwright JSON discovery IDs.
// #112 includes every #106/#107 ID plus eight world-transition tests.
export const previousCohort = {
  sha: "9ede8542af5664acdb53cf3583e112cf21fe0139",
  production: "c511b1bb8e3e744e7d17e9ffa0100c8e1b1f420788cf142f453b1c7551ab6a40",
  visual: "cebb2cb58a95d8d223f2045fde8b9c9182d856f16918a0d1eed24a3ded116c9a",
  count: 1048,
};
// #115 has the same tree as the merged #53. Keep the old IDs for historical replay.
export const cohort = {
  sha: "97d11cb5b130dfee4ba0d0c61c698f366c597663",
  production: "8f17e5620079a332ae077c3a14c1f09cb8b910ea6268fc36544f4bbd1d64d9d5",
  visual: previousCohort.visual,
  count: 1056,
};
export const baseline = "f61872f4aba07bcbdd337ab0c5ff335957c591ab59e3300525944a8a52099269";
export const digest = (ids) =>
  createHash("sha256")
    .update([...ids].sort().join("\n"))
    .digest("hex");

export function verify(reports, expected = cohort) {
  assert.equal(reports.length, 7, "Need six production reports and visual");
  const ids = new Set();
  const files = new Set();
  const shards = new Set();
  const visual = new Set();
  const { run, sha, attempt } = reports[0];
  assert.equal(attempt, 1, "Do not pool reruns");
  assert.equal(sha, expected.sha);
  for (const r of reports) {
    assert(r.run === run && r.sha === sha && r.attempt === attempt && r.version === 1);
    assert(r.runner.os === "linux" && r.runner.arch === "x64" && r.runner.cores === 4);
    assert(!shards.has(r.shard) && /^(production-[1-6]|visual-snapshots)$/.test(r.shard));
    shards.add(r.shard);
    assert(r.status === "passed" && r.tests.length === r.expected && r.expected > 0);
    assert(
      Number.isSafeInteger(r.start) && r.start > 0 && Number.isFinite(r.duration) && r.duration > 0,
    );
    const local = new Set();
    for (const t of r.tests) {
      assert(t.status === "passed" && t.retry === 0 && Number.isFinite(t.duration) && t.duration >= 0);
      assert(typeof t.id === "string" && t.id && !ids.has(t.id) && !visual.has(t.id), "Duplicate ID");
      if (r.shard === "visual-snapshots") {
        assert.equal(t.file, "tests/e2e/opt-stack-snapshots.spec.ts");
        visual.add(t.id);
      } else {
        assert(
          /^tests\/e2e\/[\w./-]+\.smoke\.spec\.ts$/.test(t.file) && !files.has(t.file),
          "Split or invalid file",
        );
        local.add(t.file);
        ids.add(t.id);
      }
    }
    for (const f of local) files.add(f);
  }
  assert.equal(visual.size, 2);
  assert.equal(digest(visual), expected.visual);
  assert.equal(ids.size, expected.count);
  assert.equal(digest(ids), expected.production);
  return ids;
}

export function pair({ run, jobs, artifacts, native, balanced }, expected = cohort) {
  assert(
    run.event === "workflow_dispatch" &&
      run.head_branch === "main" &&
      run.path === ".github/workflows/ci-e2e.yml" &&
      run.head_sha === expected.sha &&
      run.run_attempt === 1 &&
      run.conclusion === "success",
    "Wrong workflow, SHA, attempt or unsuccessful run",
  );
  assert(Number.isSafeInteger(run.id) && run.id > 0);
  const entries = jobs.filter((j) => /^production-/.test(j.name));
  assert.equal(entries.length, 12, "Native fallback or incomplete pair");
  assert.equal(new Set(entries.map((j) => j.id)).size, 12);
  for (const job of jobs) {
    assert(job.run_id === run.id && job.head_sha === run.head_sha && job.conclusion === "success");
  }
  // This pinned workflow downloads needs.plan.outputs.dist in every matrix job.
  const artifact = (name) => {
    const hits = artifacts.filter((a) => a.name === name);
    assert(
      hits.length === 1 && !hits[0].expired && hits[0].id > 0 && hits[0].workflow_run.id === run.id,
    );
    return hits[0].id;
  };
  const build = artifact("standalone-game-1");
  artifact("shard-plan-1");
  const one = (name) => {
    const hits = jobs.filter((j) => j.name === name);
    assert.equal(hits.length, 1, "Missing or ambiguous job " + name);
    return hits[0];
  };
  const ready = Date.parse(one("plan").completed_at);
  const visual = balanced.find((r) => r.shard === "visual-snapshots");
  one("visual-snapshots (2 tests)");
  artifact("timing-visual-snapshots-1");
  function arm(reports, control) {
    verify(reports, expected);
    const details = reports
      .filter((r) => r !== visual)
      .map((r) => {
        assert.equal(r.run, String(run.id));
        const job = one(r.shard + " (" + r.expected + " tests)" + (control ? " native control" : ""));
        artifact((control ? "control-" : "") + "timing-" + r.shard + "-1");
        const start = Date.parse(job.started_at);
        const end = Date.parse(job.completed_at);
        assert(
          ready <= start && start < end && start <= r.start + 1000 && r.start + r.duration <= end + 1000,
          "Invalid job window",
        );
        return { shard: r.shard, elapsed: (end - start) / 1000, wait: (start - ready) / 1000 };
      });
    const times = details.map((d) => d.elapsed);
    return { max: Math.max(...times), sum: times.reduce((a, b) => a + b, 0), details };
  }
  return { id: run.id, build, native: arm([...native, visual], true), balanced: arm(balanced, false) };
}

export function median(values) {
  const a = values.toSorted((x, y) => x - y);
  return (a[Math.floor((a.length - 1) / 2)] + a[Math.floor(a.length / 2)]) / 2;
}

// Includes failed jobs for descriptive analysis. Never grants acceptance.
export function observeJobs(run, jobs, artifacts) {
  assert.equal(run.head_sha, cohort.sha);
  assert.equal(run.run_attempt, 1);
  assert.equal(run.head_branch, "main");
  assert.equal(run.event, "workflow_dispatch");
  assert.equal(run.path, ".github/workflows/ci-e2e.yml");
  assert(["success", "failure"].includes(run.conclusion));
  const builds = artifacts.filter((a) => a.name === "standalone-game-1" && a.workflow_run.id === run.id);
  assert.equal(builds.length, 1);
  const production = jobs.filter((j) => j.name.startsWith("production-"));
  assert.equal(production.length, 12);
  function arm(control) {
    const selected = production.filter((j) => j.name.endsWith(" native control") === control);
    assert.equal(selected.length, 6);
    const times = Array.from({ length: 6 }, (_, i) => {
      const job = selected.find((j) => j.name.startsWith("production-" + (i + 1) + " ("));
      assert(job && job.head_sha === run.head_sha && job.run_id === run.id);
      assert(["success", "failure"].includes(job.conclusion));
      const elapsed = (Date.parse(job.completed_at) - Date.parse(job.started_at)) / 1000;
      assert(elapsed > 0);
      return elapsed;
    });
    return { max: Math.max(...times), sum: times.reduce((a, b) => a + b, 0) };
  }
  return { id: run.id, build: builds[0].id, native: arm(true), balanced: arm(false), diagnostic: true };
}

export function score(pairs) {
  const n = pairs.length;
  assert.equal(new Set(pairs.map((p) => p.id)).size, n, "Run reused");
  assert.equal(new Set(pairs.map((p) => p.build)).size, n, "Build reused across runs");
  if (!n) return { pairs: 0, pass: false };
  const stats = (key) => {
    const native = median(pairs.map((p) => p.native[key]));
    const balanced = median(pairs.map((p) => p.balanced[key]));
    return { native, balanced, changePct: (100 * (balanced - native)) / native };
  };
  const max = stats("max");
  const sum = stats("sum");
  return {
    pairs: n,
    max,
    sum,
    pass: !pairs.some((p) => p.diagnostic) && n >= 10 && max.changePct <= -10 && sum.changePct <= 5,
  };
}
