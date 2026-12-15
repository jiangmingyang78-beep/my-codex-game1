import { annotate, isShard, phases, publication, role, seconds } from "./workflow.mjs";

function cohort({ event, head_branch }) {
  if (event === "pull_request") return "PR";
  if (event === "push" && head_branch === "main") return "main";
  if (event === "workflow_dispatch") return "manual";
  if (event === "schedule") return "scheduled";
  return event;
}

// A PR head can be tested in several different synthetic merges. Only accept
// the merge recorded by this run's local reusable workflows.
function testedSha(run) {
  if (run.event !== "pull_request") return run.head_sha;
  const refs = (run.referenced_workflows ?? []).filter((w) => /^refs\/pull\/\d+\/merge$/.test(w.ref));
  const shas = new Set(refs.map((w) => w.sha));
  return shas.size === 1 && refs[0].sha !== run.head_sha ? refs[0].sha : null;
}

function selectJobs(run, source) {
  const unique = new Map();
  for (const job of source) {
    if (String(job.run_id) !== String(run.id) || job.head_sha !== run.head_sha ||
      !job.id || !Number.isInteger(job.run_attempt) || job.run_attempt < 1 || job.run_attempt > run.run_attempt) continue;
    unique.set(job.id, { ...job, key: role(job.name) });
  }
  // Partial reruns can clone old jobs with new IDs and attempt numbers. Keep
  // the original execution for dependencies and the latest available reports.
  const ordered = [...unique.values()].sort((a, b) => a.run_attempt - b.run_attempt || a.id - b.id);
  const firstAttempt = new Map();
  const start = Date.parse(run.run_started_at);
  return ordered.filter((job) => {
    const end = Date.parse(job.completed_at);
    if (run.run_attempt > 1 && job.run_attempt === run.run_attempt && end < start) return false;
    if (!Number.isFinite(end) || !Number.isFinite(Date.parse(job.started_at))) return true;
    const execution = JSON.stringify([job.name, job.started_at, job.completed_at, job.conclusion]);
    if (!firstAttempt.has(execution)) firstAttempt.set(execution, job.run_attempt);
    return firstAttempt.get(execution) === job.run_attempt;
  });
}

function browserReports(run, sha, history, timings) {
  const latest = new Map();
  for (const job of history.filter((j) => isShard(j.key))) {
    const matches = timings.filter((t) => sha && t.version === 1 && t.sha === sha &&
      t.run === String(run.id) && t.attempt === job.run_attempt && job.key === t.shard &&
      (t.job_id === undefined || String(t.job_id) === String(job.id)));
    // Reporter v1 has no job ID. Fail closed for ambiguous shard identities.
    if (matches.length !== 1 || job.conclusion === "skipped") continue;
    const report = matches[0];
    if (report.job_id === undefined && history.some((other) => other !== job &&
      other.run_attempt === job.run_attempt && other.key === job.key)) continue;
    latest.set(job.key, {
      shard: job.key, attempt: job.run_attempt, jobId: job.id,
      startMs: Number.isFinite(report.start) ? report.start : null,
      seconds: Number.isFinite(report.duration) && report.duration >= 0 ? report.duration / 1000 : null,
    });
  }
  return latest;
}

function spread(times) {
  if (times.length < 2 || !times.every(Number.isFinite)) return null;
  return (Math.max(...times) - Math.min(...times)) / 1000;
}

function stats(jobs, reports) {
  const prod = jobs.filter((j) => /^production-\d+$/.test(j.key) && j.conclusion !== "skipped");
  const durations = prod.map((j) => j.seconds);
  const complete = prod.length && durations.every(Number.isFinite);
  const sum = complete ? durations.reduce((a, b) => a + b) : null;
  const slowest = complete ? Math.max(...durations) : null;
  const finished = prod.length && prod.every((j) => j.conclusion);
  return {
    jobs: prod.length, cumulativeSeconds: sum,
    jobStartSpreadSeconds: spread(prod.map((j) => Date.parse(j.start))),
    testStartSpreadSeconds: spread(prod.map((j) => {
      const report = reports.get(j.key);
      return report?.jobId === j.id ? report.startMs : null;
    })),
    slowestSeconds: slowest, slowestJob: complete ? prod.find((j) => j.seconds === slowest).key : null,
    averageSeconds: complete ? sum / prod.length : null,
    slowestToAverage: sum ? slowest * prod.length / sum : null,
    failures: finished ? prod.filter((j) => ["failure", "timed_out"].includes(j.conclusion)).length : null,
    cancellations: finished ? prod.filter((j) => j.conclusion === "cancelled").length : null,
  };
}

export function analyze({ run, pages, jobs: raw }, timings = []) {
  if (!run?.id || !run.head_sha || !Number.isInteger(run.run_attempt) || run.run_attempt < 1) {
    throw new Error("Missing run identity");
  }
  const history = selectJobs(run, pages ? pages.flatMap((p) => p.jobs) : raw);
  const current = history.filter((j) => j.run_attempt === run.run_attempt);
  const jobs = current.map((job) => ({
    id: job.id, key: job.key, conclusion: job.conclusion, start: job.started_at, end: job.completed_at,
    seconds: job.conclusion === "skipped" ? null : seconds(job.started_at, job.completed_at),
    phases: phases(job.steps ?? []), readySeconds: null, estimatedStartWaitSeconds: null,
  }));
  const previous = new Map(history.filter((job) => job.run_attempt < run.run_attempt)
    .map((job) => [job.key, job]));
  for (const job of jobs) previous.delete(job.key);
  const carriedShards = [...previous.values()].filter((job) => isShard(job.key) && job.conclusion === "success")
    .map((job) => ({ shard: job.key, attempt: job.run_attempt, jobId: job.id }));
  const executionSha = testedSha(run);
  const reports = browserReports(run, executionSha, history, timings);
  const trigger = run.run_attempt === 1 ? run.created_at : run.run_started_at;
  const end = run.conclusion ? run.updated_at : null;
  const path = annotate(jobs, [...previous.values()], trigger);
  return {
    version: 1, runId: run.id, attempt: run.run_attempt, cohort: cohort(run),
    headSha: run.head_sha, executionSha, conclusion: run.conclusion, deployment: publication(current),
    trigger, end, wallSeconds: seconds(trigger, end), path, production: stats(jobs, reports),
    jobs, carriedShards, latestReports: [...reports.values()],
  };
}
