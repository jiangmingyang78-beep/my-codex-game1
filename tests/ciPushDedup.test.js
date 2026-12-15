import assert from "node:assert/strict";
import test from "node:test";
import { decide } from "../scripts/ci/push-dedup/decide.mjs";
import { inspect, report } from "../scripts/ci/push-dedup/query.mjs";
import { verified } from "./fixtures/ci-push-dedup/verified.mjs";

test("Push dedup records distinct head/merge, matching baselines and both platform minutes", () => {
  const { push, data } = verified();
  const hit = decide(push, data);
  assert.equal(hit.decision, "skip");
  assert.equal(hit.evidence.head, push.sha);
  assert.equal(hit.evidence.merge, data.merge.sha);
  assert.equal(hit.evidence.baseline, hit.evidence.base);
  assert.match(report(hit), /would_skip=true.*1\/1.*6\.00/s);
  push.before = "0".repeat(40);
  assert.equal(decide(push, data).decision, "skip");
  push.defaultBranch = "develop";
  assert.equal(decide(push, data).decision, "run");
});

const other = "f".repeat(40);
for (const [name, mutate] of Object.entries({
  tag: (_, p) => p.type = "tag",
  deleted: (_, p) => p.deleted = true,
  dependabot: (_, p) => p.actor = "dependabot[bot]",
  "new push": (_, p) => p.after = other,
  "missing before": (_, p) => delete p.before,
  "old budget baseline": (_, p) => p.before = other,
  "no PR": (d) => d.pulls.length = 0,
  "ambiguous PR": (d) => d.pulls.push(d.pr),
  "same branch on fork": (d) => d.pulls[0].head.repo.id++,
  "wrong branch": (d) => d.pr.head.ref = "feature",
  "wrong head": (d) => d.pr.head.sha = other,
  "wrong target": (d) => d.pr.base.ref = "next",
  closed: (d) => d.pr.state = "closed",
  draft: (d) => d.pr.draft = true,
  conflict: (d) => d.pr.mergeable = false,
  "unknown mergeability": (d) => d.pr.mergeable = null,
  "missing concurrent run": (d) => d.runs.length = 0,
  "ambiguous run": (d) => d.runs.push(d.runs[0]),
  queued: (d) => d.runs[0].status = "queued",
  running: (d) => d.runs[0].status = "in_progress",
  failed: (d) => d.runs[0].conclusion = "failure",
  cancelled: (d) => d.runs[0].conclusion = "cancelled",
  "wrong workflow": (d) => d.runs[0].path = ".github/workflows/check.yml",
  "wrong event": (d) => d.runs[0].event = "workflow_dispatch",
  "unrelated PR": (d) => d.runs[0].pull_requests[0].number++,
  "missing PR link": (d) => d.runs[0].pull_requests = [],
  "old PR base": (d) => d.runs[0].pull_requests[0].base.sha = other,
  "incorrect run commit": (d) => d.runs[0].head_sha = d.merge.sha,
  "missing merge proof": (d) => delete d.runs[0].referenced_workflows,
  "stale merge": (d) => d.runs[0].referenced_workflows[0].sha = other,
  "wrong merge ref": (d) => d.runs[0].referenced_workflows[0].ref = "refs/pull/42/merge",
  "missing Windows": (d) => d.jobs.splice(1, 1),
  "wrong platform": (d) => d.jobs[1].labels = ["ubuntu-24.04"],
  "skipped P95": (d) => d.jobs[1].steps.find((s) => s.name.includes("P95")).conclusion = "skipped",
  "Linux failed": (d) => d.jobs[0].conclusion = "failure",
  "failed acceptance": (d) => d.jobs[2].conclusion = "failure",
  "green names from another run": (d) => d.jobs[1].run_id++,
  "mixed attempts": (d) => d.jobs[1].run_attempt++,
  "different merge tree": (d) => d.merge.tree.sha = other,
  "old merge base": (d) => d.merge.parents[0].sha = other,
  "newer branch tip": (d) => d.latest.head = other,
  "newer main": (d) => d.latest.base = other,
  "stale PR": (d) => d.latest.pr.draft = true,
  "second candidate": (d) => d.latest.pulls.push(d.pr),
  "run restarted": (d) => d.latest.runs[0].run_attempt++,
  "different injected build SHA": (d) => d.buildSha = d.merge.sha,
  "unknown build SHA": (d) => delete d.buildSha,
})) {
  test("Push dedup retains health for " + name, () => {
    const { push, data } = verified();
    mutate(data, push);
    assert.equal(decide(push, data).decision, "run");
  });
}

function mockRequest(data, replace = () => {}) {
  const requests = new Map();
  return async (url) => {
    const { pathname, searchParams } = new URL(url, "https://example.test");
    const repeat = requests.has(pathname);
    requests.set(pathname, true);
    const state = repeat ? data.latest : data;
    const override = replace(pathname, repeat);
    if (override) return override;
    const { jobs, head, merge } = data;
    switch (pathname) {
      case "/pulls":
        assert.equal(searchParams.get("head"), "owner:feat/a+b");
        return Response.json(state.pulls);
      case "/pulls/41": return Response.json(state.pr);
      case "/actions/workflows/ci.yml/runs":
        assert.equal(searchParams.get("head_sha"), head.sha);
        assert.equal(searchParams.get("event"), "pull_request");
        return Response.json({ total_count: 1, workflow_runs: state.runs });
      case "/actions/runs/12/attempts/1/jobs": return Response.json({ total_count: 3, jobs });
      case "/git/commits/" + head.sha: return Response.json(head);
      case "/git/commits/" + merge.sha: return Response.json(merge);
      case "/git/ref/heads/feat/a%2Bb": return Response.json({ object: { sha: data.latest.head } });
      case "/git/ref/heads/main": return Response.json({ object: { sha: data.latest.base } });
      default: throw new Error("Unexpected endpoint");
    }
  };
}

test("Push dedup checks one run attempt then re-reads both refs, PR and candidates", async () => {
  const { push, data } = verified();
  const execute = () => inspect(push, mockRequest(data), data.buildSha);
  assert.deepEqual(await execute(), decide(push, data));
  data.latest.runs[0].status = "queued";
  assert.equal((await execute()).reason, "state_changed");
  data.runs[0].status = "in_progress";
  assert.equal((await execute()).reason, "run_not_verified");
});

test("Push dedup handles timeout, denied access, rate limits, truncated or empty responses", async () => {
  const { push, data } = verified();
  for (const [reason, replace] of [
    ["timeout", () => { throw new DOMException("timeout", "TimeoutError"); }],
    ["api_403", () => new Response(null, { status: 403 })],
    ["api_429", () => new Response(null, { status: 429 })],
    ["pagination", () => Response.json(data.pulls, { headers: { link: '<next>; rel="next"' } })],
    ["pagination", (path) => path.endsWith("/jobs") && Response.json({ total_count: 4, jobs: data.jobs })],
    ["api_error", () => new Response(null)],
  ]) {
    const result = await inspect(push, mockRequest(data, replace), data.buildSha);
    assert.equal(result.decision, "run");
    assert.equal(result.reason, reason);
    assert.match(report(result), /would_skip=false.*0\/1.*0\.00/s);
  }
});
