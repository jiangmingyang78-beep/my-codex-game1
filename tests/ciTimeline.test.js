import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { analyze } from "../scripts/ci/timeline/analyze.mjs";
import { main } from "../scripts/ci/timeline/index.mjs";

const fixture = "tests/fixtures/ci-timeline/";
const input = fixture + "quality-94.json";
const timings = fixture + "timings-94.json";
const read = (file) => JSON.parse(readFileSync(file, "utf8"));

test("CI timeline replays #94 across pages, separating overlap, startup and measured test spread", () => {
  const result = analyze(read(input), read(timings));
  assert.equal(result.wallSeconds, 2637);
  assert.equal(result.jobs.length, 18);
  assert.deepEqual(result.path.map((id) => result.jobs.find((j) => j.id === id).key),
    ["windows", "plan", "production-1", "visual-and-e2e", "accept"]);
  const p = result.production;
  assert.equal(p.jobs, 6);
  assert.equal(p.cumulativeSeconds, 8778);
  assert.equal(p.slowestSeconds, 2031);
  assert.equal(p.slowestJob, "production-1");
  assert.equal(p.averageSeconds, 1463);
  assert.equal(p.jobStartSpreadSeconds, 512);
  assert.equal(p.testStartSpreadSeconds, 503.067);
  const first = result.jobs.find((job) => job.key === "production-1");
  assert.equal(first.readySeconds, 312);
  assert.equal(first.estimatedStartWaitSeconds, 273);
  assert.deepEqual(first.phases, { setup: 27, checkout: 2, dependencies: 11, download: 0,
    playwright: 1985, upload: 2, acceptance: null, deployment: null });
  assert.equal(result.jobs.find((job) => job.key === "production-2").phases.download, null);
});

test("CI timeline verifies the PR merge ref and isolates runs, job IDs, attempts and duplicate pages", () => {
  const data = read(input);
  const reports = read(timings);
  const [job] = data.pages[1].jobs;
  data.pages.push({ jobs: [job, { ...job, run_id: 7, id: 7 }, { ...job, id: 8, head_sha: "other" }] });
  const [one, ...rest] = reports;
  const result = analyze(data, [...rest, { ...one, run: "7" }, { ...one, attempt: 2 },
    { ...one, job_id: 8 }, { ...one, sha: data.run.head_sha }]);
  assert.equal(result.production.jobs, 6);
  assert.equal(result.production.testStartSpreadSeconds, null);
  assert.equal(result.latestReports.length, 6);
  assert.equal(analyze(data).executionSha, one.sha);
  const other = "f".repeat(40);
  data.commits = [{ sha: other, parents: [{ sha: "base" }, { sha: data.run.head_sha }] }];
  assert.equal(analyze(data, [{ ...one, sha: other }]).latestReports.length, 0);
  data.run.referenced_workflows[0].sha = other;
  assert.equal(analyze(data, reports).executionSha, null);
  delete data.run.referenced_workflows;
  assert.equal(analyze(data, reports).latestReports.length, 0);
});

test("CI timeline limits partial reruns to this attempt while retaining latest available reports", () => {
  const data = read(input);
  const reports = read(timings);
  const prior = data.pages.flatMap((page) => page.jobs);
  const rerun = prior.filter((j) => /production-[12] /.test(j.name)).map((job, i) => ({
    ...job, id: i + 1, run_attempt: 2, started_at: "2026-12-16T10:00:10Z", completed_at: "2026-12-16T10:00:40Z",
    conclusion: i === 0 ? "failure" : "cancelled", steps: [],
  }));
  data.pages.push({ jobs: rerun });
  Object.assign(data.run, { run_attempt: 2, run_started_at: "2026-12-16T10:00:00Z",
    updated_at: "2026-12-16T10:00:45Z", conclusion: "failure" });
  const result = analyze(data, [...reports, { ...reports[0], attempt: 2, start: Date.parse(rerun[0].started_at) }]);
  assert.equal(result.wallSeconds, 45);
  assert.equal(result.jobs.length, 2);
  assert.equal(result.jobs[0].estimatedStartWaitSeconds, 10);
  assert.equal(result.production.failures, 1);
  assert.equal(result.production.cancellations, 1);
  assert.equal(result.production.cumulativeSeconds, 60);
  assert.equal(result.production.testStartSpreadSeconds, null);
  assert.equal(result.carriedShards.length, 5);
  assert.equal(result.latestReports.length, 7);
  assert.equal(result.latestReports.find((r) => r.shard === "production-1").attempt, 2);
  assert.equal(result.latestReports.find((r) => r.shard === "production-2").attempt, 1);
  rerun[1].completed_at = null;
  assert.equal(analyze(data).production.cumulativeSeconds, null);
});

test("CI timeline separates cohorts and requires actual deployment evidence on a successful run", () => {
  const { run } = read(input);
  const deploy = { name: "deploy", id: 101, run_id: run.id, run_attempt: 1, head_sha: run.head_sha, conclusion: "skipped" };
  const sample = (event) => analyze({ run: { ...run, event, head_branch: "main" }, jobs: [deploy] });
  assert.equal(sample("push").cohort, "main");
  assert.equal(sample("schedule").cohort, "scheduled");
  assert.equal(sample("workflow_dispatch").cohort, "manual");
  assert.equal(sample("push").deployment, "skipped");
  deploy.conclusion = "success";
  assert.equal(sample("push").deployment, null);
  deploy.steps = [{ name: "Run actions/deploy-pages@abc", conclusion: "skipped" }];
  assert.equal(sample("push").deployment, "skipped");
  deploy.steps[0].conclusion = "success";
  assert.equal(sample("push").deployment, "deployed");
});

test("CI timeline CLI reads attempt pages and produces identical reports offline without calling gh", (t) => {
  const out = mkdtempSync(join(tmpdir(), "timeline-"));
  t.after(() => rmSync(out, { recursive: true, force: true }));
  const { run, pages } = read(input);
  const args = ["--run-id", String(run.id), "--attempt", "1", "--out", out, "--timings", timings];
  const endpoint = "actions/runs/" + run.id + "/attempts/1";
  main(args, (path, paginate) => {
    if (path === endpoint) return run;
    assert.equal(path, endpoint + "/jobs?per_page=100");
    assert.equal(paginate, true);
    return pages;
  });
  const result = read(join(out, "timeline.json"));
  assert.equal(result.version, 1);
  assert.equal(result.production.testStartSpreadSeconds, 503.067);
  assert.equal(result.jobs[0].phases.setup, "unknown");
  main([...args, "--input", input], assert.fail);
  assert.deepEqual(read(join(out, "timeline.json")), result);
  assert.match(readFileSync(join(out, "timeline.md"), "utf8"), /启动等待估算/);
  assert.throws(() => main(["--input", input, "--attempt", "2"], assert.fail), /identity/);
});

test("CI timeline recognizes optional checkpoints without attributing their time to start waits", () => {
  const data = read(input);
  const checkpoint = (id, name, end) => ({ id, name, run_id: data.run.id, run_attempt: 1,
    head_sha: data.run.head_sha, conclusion: "success", completed_at: "2026-12-15T07:" + end + "Z" });
  data.pages.push({ jobs: [
    checkpoint(1, "quality / before-verify", "14:02"),
    checkpoint(2, "quality / before-matrix", "18:00"),
    checkpoint(3, "quality / new-job", "18:03"),
  ] });
  const { jobs } = analyze(data);
  const find = (key) => jobs.find((j) => j.key === key);
  assert.equal(find("windows").limitingJob, 1);
  assert.equal(find("before-matrix").limitingJob, find("windows").id);
  assert.equal(find("plan").limitingJob, 2);
  assert.equal(find("plan").estimatedStartWaitSeconds, 62);
  assert.equal(find("new-job").end, "2026-12-15T07:18:03Z");
  assert.equal(find("new-job").estimatedStartWaitSeconds, null);
});

test("Pages #48 rerun counts only fresh work when GitHub reissues IDs with old timestamps", () => {
  const data = read(input);
  const reports = read(timings);
  const prior = data.pages.flatMap((page) => page.jobs);
  const copies = prior.map((job, i) => ({ ...job, id: i + 1, run_attempt: 2 }));
  const fresh = copies.find((job) => job.name.includes("production-1 "));
  Object.assign(data.run, { run_attempt: 2, run_started_at: "2026-12-16T11:18:19Z", updated_at: "2026-12-16T11:35:56Z" });
  Object.assign(fresh, { started_at: "2026-12-16T11:18:24Z", completed_at: "2026-12-16T11:35:00Z" });
  const report = { ...reports[0], attempt: 2, start: Date.parse(fresh.started_at) };
  const result = analyze({ ...data, pages: [{ jobs: copies }, ...data.pages] }, [...reports, report]);
  assert.deepEqual(result.path, [fresh.id]);
  assert.equal(result.jobs.length, 1);
  assert.equal(result.jobs[0].estimatedStartWaitSeconds, 5);
  assert.equal(result.production.cumulativeSeconds, 996);
  assert.equal(result.carriedShards.length, 6);
  assert.equal(result.latestReports.length, 7);
  assert.equal(result.latestReports.filter((r) => r.attempt === 2).length, 1);

  // Without prior pages the stale work must still be excluded, without inventing its origin.
  const partial = analyze({ run: data.run, jobs: copies }, [report]);
  assert.equal(partial.production.cumulativeSeconds, 996);
  assert.deepEqual(partial.carriedShards, []);
});

test("multiple copies retain the original attempt and a genuine rerun at the boundary counts", () => {
  const data = read(input);
  const prior = data.pages.flatMap((p) => p.jobs).find((j) => j.name.includes("production-2 "));
  const copy = { ...prior, run_attempt: 2, id: 2 };
  const fresh = { ...prior, id: 3, run_attempt: 3, started_at: "2026-12-17T11:00:00Z", completed_at: "2026-12-17T11:00:12Z" };
  const run = { ...data.run, run_attempt: 3, run_started_at: fresh.started_at, updated_at: fresh.completed_at };
  const reused = analyze({ run, jobs: [copy, prior, { ...copy, id: 4, run_attempt: 3 }] });
  assert.deepEqual(reused.carriedShards, [{ shard: "production-2", attempt: 1, jobId: prior.id }]);
  const rerun = analyze({ run, jobs: [copy, fresh, prior] });
  assert.equal(rerun.production.cumulativeSeconds, 12);
  assert.deepEqual(rerun.carriedShards, []);
});
