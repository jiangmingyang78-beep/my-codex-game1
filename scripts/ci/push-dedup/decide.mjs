import { createHash } from "node:crypto";

const zero = "0".repeat(40);
const sha = (value) => typeof value === "string" && /^[a-f0-9]{40}$/.test(value) && value !== zero;
const id = (value) => Number.isSafeInteger(value) && value > 0;
const green = (item) => item?.status === "completed" && item.conclusion === "success";

const required = [
  ["verify / Static checks, regression tests, and production smoke tests", "ubuntu-24.04", [
    "Install locked dependencies", "Preflight native SWC", "Typecheck", "Biome", "Validate static data",
    "Check code hygiene", "Dependency warning ratchet", "Knip", "Golden command tapes", "Unit tests", "Build and verify production output",
    "Bundle gzip budget ratchet", "Install Playwright Chromium", "Headless smoke", "Mobile viewport and 4x CPU smoke",
    "Share the verified production build",
  ]],
  ["verify / Windows build and Chromium smoke tests", "windows-2025", [
    "Install locked dependencies", "Preflight native SWC", "Typecheck", "Check dependency boundaries",
    "Headless simulation P95 budget", "Build production game", "Verify production output",
    "Install Playwright Chromium", "Headless smoke", "Confirm Windows checks",
  ]],
  ["Accept verified build", "ubuntu-24.04", ["Require all checks before releasing artifact IDs"]],
];

function verifiedMinutes(jobs, run) {
  let seconds = 0;
  for (const [name, platform, steps] of required) {
    const matches = jobs.filter((job) => job?.name === name);
    const job = matches[0];
    if (matches.length !== 1 || !green(job) || job.run_id !== run.id ||
        job.run_attempt !== run.run_attempt || job.head_sha !== run.head_sha ||
        !Array.isArray(job.labels) || !job.labels.includes(platform) ||
        !Array.isArray(job.steps) || !steps.every((step) =>
          job.steps.some((item) => item.name === step && green(item)))) return null;
    if (name.startsWith("verify /")) {
      const duration = Date.parse(job.completed_at) - Date.parse(job.started_at);
      if (!(duration > 0)) return null;
      seconds += duration / 1000;
    }
  }
  return seconds / 60;
}

function matchesRefs(candidate, push, pr) {
  const same = (side, ref, commit) =>
    side?.repo?.id === push.repoId && side.ref === ref && side.sha === commit;
  return candidate?.number === pr.number &&
    same(candidate.head, push.branch, push.sha) && same(candidate.base, "main", pr.base.sha);
}

function currentPR(candidate, push, pr) {
  return matchesRefs(candidate, push, pr) && candidate.state === "open" && candidate.draft === false &&
    candidate.head.repo.full_name === push.repo && candidate.base.repo.full_name === push.repo;
}

function matchesRun(run, push, pr) {
  return green(run) && id(run.id) && id(run.run_attempt) &&
    run.event === "pull_request" && run.path === ".github/workflows/ci.yml" &&
    run.head_sha === push.sha && run.head_branch === push.branch &&
    run.repository?.id === push.repoId && run.head_repository?.id === push.repoId &&
    Array.isArray(run.pull_requests) && run.pull_requests.length === 1 &&
    matchesRefs(run.pull_requests[0], push, pr);
}

// One immutable snapshot. Missing or incomplete evidence never authorizes a skip.
export function decide(push, data = {}) {
  const { pulls, pr, runs, jobs, head, merge, latest } = data;
  const evidence = {
    head: sha(push.sha) ? push.sha : null,
    merge: sha(pr?.merge_commit_sha) ? pr.merge_commit_sha : null,
    baseline: sha(push.before) ? push.before : push.before === zero ? "origin/main" : null,
    base: sha(pr?.base?.sha) ? pr.base.sha : null,
  };
  const keep = (reason) => ({ decision: "run", reason, evidence, minutes: 0 });
  if (push.event !== "push" || push.type !== "branch" || !push.branch || push.branch === "main" ||
      push.actor === "dependabot[bot]" || !push.actor || !push.repo || !id(push.repoId) ||
      push.deleted !== false || !evidence.head || push.after !== push.sha) return keep("not_branch_push");
  if (!Array.isArray(pulls) || pulls.length !== 1) return keep("no_unique_pr");
  if (!id(pr?.number) || !evidence.base || !evidence.merge || !currentPR(pulls[0], push, pr) ||
      !currentPR(pr, push, pr) || pr.mergeable !== true) return keep("pr_not_ready");
  evidence.pr = pr.number;
  if (push.before !== evidence.base && !(push.before === zero && push.defaultBranch === "main"))
    return keep("baseline_mismatch");
  if (!Array.isArray(runs) || runs.length !== 1) return keep("no_unique_run");
  const run = runs[0];
  if (!matchesRun(run, push, pr)) return keep("run_not_verified");
  evidence.run = run.id;
  evidence.attempt = run.run_attempt;
  const checkPath = push.repo + "/.github/workflows/check.yml@";
  const refs = Array.isArray(run.referenced_workflows)
    ? run.referenced_workflows.filter((wf) => wf?.path?.startsWith(checkPath)) : [];
  if (refs.length !== 1 || refs[0].path !== checkPath + evidence.merge ||
      refs[0].ref !== "refs/pull/" + pr.number + "/merge" || refs[0].sha !== evidence.merge)
    return keep("unverified_merge");
  const minutes = Array.isArray(jobs) ? verifiedMinutes(jobs, run) : null;
  if (minutes === null) return keep("missing_checks");
  if (head?.sha !== push.sha || merge?.sha !== evidence.merge ||
      merge.parents?.length !== 2 || merge.parents[0]?.sha !== evidence.base ||
      merge.parents[1]?.sha !== push.sha || !sha(head.tree?.sha) || head.tree.sha !== merge.tree?.sha)
    return keep("different_tree");
  evidence.tree = head.tree.sha;
  if (latest?.pulls?.length !== 1 || !currentPR(latest.pulls[0], push, pr) ||
      !currentPR(latest.pr, push, pr) || latest.pr.mergeable !== true ||
      latest.pr.merge_commit_sha !== evidence.merge || latest.head !== push.sha ||
      latest.base !== evidence.base || latest.runs?.length !== 1 ||
      !matchesRun(latest.runs[0], push, pr) || latest.runs[0].id !== run.id ||
      latest.runs[0].run_attempt !== run.run_attempt) return keep("state_changed");
  if (data.buildSha !== push.sha) return keep("build_stamp_differs");
  return { decision: "skip", reason: "equivalent", evidence, minutes };
}

// check.yml currently stamps github.sha on both platforms. On a PR this is the
// merge commit. The stamp is included in gzipped JS, so equal trees alone lose
// coverage. Only recognize a shared head stamp in both build steps.
export function sharedBuildSha(workflow, head) {
  const lines = workflow.replaceAll("\r\n", "\n");
  const common = "VITE_COMMIT_SHA: ${{ github.event.pull_request.head.sha || github.sha }}";
  if (lines.split(common).length !== 3) return null;
  // Pin the reviewed check.yml at e4aa0e7 except for the two build stamps.
  // In particular, a commented-out setting or a different checkout must fail closed.
  const normalized = lines.replaceAll(common, "VITE_COMMIT_SHA: ${{ github.sha }}");
  const digest = createHash("sha256").update(normalized).digest("hex");
  return digest === "a2d16614d3bba8d22e309ef3f10a86e87613f190f8d8d50c02cf44c45a757635" ? head : null;
}
