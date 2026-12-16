import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { sharedBuildSha } from "../scripts/ci/push-dedup/decide.mjs";

const readWorkflow = (name) => readFileSync(`.github/workflows/${name}.yml`, "utf8").replaceAll("\r\n", "\n");
const workflow = readWorkflow("ci-pr");
const check = readWorkflow("check");

// Evaluate the workflow's actual boolean expressions over synthetic contexts.
// A status function disables Actions' implicit success() guard on needs.
function condition(job) {
  const block = workflow.split("\n  " + job + ":\n")[1].split(/\n  \w+:/)[0];
  const expression = block.match(/^    if: (?:>-\n)?([^\n]+(?:\n      .+)*)/m)[1];
  const guard = expression.includes("cancelled()") ? "" : "needs.detect.result == 'success' && ";
  const evaluate = new Function("github", "needs", "vars", "cancelled", "return " + guard + "(" + expression + ")");
  return ({ event = "push", type = "branch", result = "success", decision = "skip", enabled = "",
    cancelled = false, actor = "user", head = "owner/game" } = {}) => evaluate({
    event_name: event, ref_type: type, ref: "refs/heads/feat", repository: "owner/game", actor,
    event: { pull_request: { head: { repo: { full_name: head } } } },
  }, { detect: { result, outputs: { decision } } }, { CI_PUSH_DEDUP: enabled }, () => cancelled);
}

test("Push dedup needs + if keeps health on detector failure but honors workflow cancellation", () => {
  assert.match(workflow, /  health:\n    needs: detect\n/);
  assert.match(workflow, /decision: \$\{\{ steps.compare.outputs.decision \}\}/);
  const health = condition("health");
  for (const enabled of ["", "false", "enabled"]) {
    for (const result of ["success", "skipped", "failure", "cancelled"]) {
      for (const decision of ["", "run", "unknown", "skip"]) {
        const args = { result, decision, enabled };
        assert.equal(health(args), !(enabled === "enabled" && result === "success" && decision === "skip"));
        assert.equal(health({ ...args, cancelled: true }), false);
        assert.equal(health({ ...args, event: "workflow_dispatch" }), true);
        assert.equal(health({ ...args, event: "pull_request" }), false);
        assert.equal(health({ ...args, type: "tag" }), true);
      }
    }
  }
});

test("Push dedup preserves triggers, branch cancellation and fork/Dependabot comment exclusions", () => {
  assert.match(workflow, /on:\n  pull_request:\n  push:\n    branches-ignore: \[main\]\n  workflow_dispatch:/);
  assert.match(workflow, /group: game-check-.*github.event.pull_request.number \|\| github.ref/);
  assert.match(workflow, /cancel-in-progress: .*'pull_request'.*'push'.*'branch'/);
  assert.doesNotMatch(workflow.split("  dependencies:")[0], /: write/);
  const detect = condition("detect");
  const comment = condition("dependencies");
  assert.equal(detect(), true);
  assert.equal(detect({ type: "tag" }), false);
  assert.equal(detect({ event: "workflow_dispatch" }), false);
  assert.equal(comment(), false);
  assert.equal(comment({ event: "workflow_dispatch" }), false);
  const pr = { event: "pull_request" };
  assert.equal(detect(pr), false);
  assert.equal(comment(pr), true);
  assert.equal(comment({ ...pr, head: "fork/game" }), false);
  assert.equal(comment({ ...pr, actor: "dependabot[bot]" }), false);
});

test("Push dedup protects SHA-sensitive gzip checks in the real reusable workflow", () => {
  const head = "1".repeat(40);
  const actual = "VITE_COMMIT_SHA: ${{ github.sha }}";
  const shared = "VITE_COMMIT_SHA: ${{ github.event.pull_request.head.sha || github.sha }}";
  assert.equal(sharedBuildSha(check, head), null);
  assert.equal(sharedBuildSha(check.replace(actual, shared), head), null);
  assert.equal(sharedBuildSha(check.replaceAll(actual, shared), head), head);
});
