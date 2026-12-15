// A synthetic, same-build-input case. It does not claim that today's build stamp matches.
export function verified() {
  const sha = "1".repeat(40);
  const before = "2".repeat(40);
  const merged = "3".repeat(40);
  const tree = { sha: "4".repeat(40) };
  const repo = { id: 1, full_name: "owner/game" };
  const push = {
    event: "push", repo: repo.full_name, repoId: repo.id, actor: "user", type: "branch",
    branch: "feat/a+b", sha, before, after: sha, deleted: false, defaultBranch: "main",
  };
  const pr = {
    number: 41, state: "open", draft: false, mergeable: true, merge_commit_sha: merged,
    head: { repo, ref: push.branch, sha }, base: { repo, ref: "main", sha: before },
  };
  const run = {
    id: 12, run_attempt: 1, path: ".github/workflows/ci.yml", event: "pull_request",
    head_sha: sha, head_branch: push.branch, repository: repo, head_repository: repo,
    status: "completed", conclusion: "success", pull_requests: [structuredClone(pr)],
    referenced_workflows: [{
      path: "owner/game/.github/workflows/check.yml@" + merged, sha: merged, ref: "refs/pull/41/merge",
    }],
  };
  function job(name, label, steps) {
    return {
      name, labels: [label], run_id: run.id, run_attempt: run.run_attempt, head_sha: sha,
      status: "completed", conclusion: "success",
      started_at: "2026-10-11T01:00:00Z", completed_at: "2026-10-11T01:03:00Z",
      steps: steps.map((name) => ({ name, status: "completed", conclusion: "success" })),
    };
  }
  const jobs = [
    job("verify / Static checks, regression tests, and production smoke tests", "ubuntu-24.04", [
      "Install locked dependencies", "Preflight native SWC", "Typecheck", "Biome", "Validate static data",
      "Check code hygiene", "Dependency warning ratchet", "Knip", "Golden command tapes", "Unit tests", "Build and verify production output",
      "Bundle gzip budget ratchet", "Install Playwright Chromium", "Headless smoke", "Mobile viewport and 4x CPU smoke",
      "Share the verified production build",
    ]),
    job("verify / Windows build and Chromium smoke tests", "windows-2025", [
      "Install locked dependencies", "Preflight native SWC", "Typecheck", "Check dependency boundaries",
      "Headless simulation P95 budget", "Build production game", "Verify production output",
      "Install Playwright Chromium", "Headless smoke", "Confirm Windows checks",
    ]),
    job("Accept verified build", "ubuntu-24.04", ["Require all checks before releasing artifact IDs"]),
  ];
  const pulls = [structuredClone(pr)];
  const runs = [run];
  const data = {
    pulls, pr, runs, jobs, head: { sha, tree },
    merge: { sha: merged, parents: [{ sha: before }, { sha }], tree: { ...tree } },
    latest: structuredClone({ pulls, pr, runs, head: sha, base: before }),
    buildSha: sha,
  };
  return { push, data };
}
