import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const read = (name) => readFileSync(name, "utf8").replaceAll("\r\n", "\n");
const ci = read(".github/workflows/ci.yml");
const pages = read(".github/workflows/deploy-pages.yml");
const history = JSON.parse(read("tests/fixtures/ci-pages/history.json"));
const main = "refs/heads/main";
const A = "a".repeat(40);
const B = "b".repeat(40);
const C = "c".repeat(40);

// Exercise the actual workflow bodies offline. Never pass credentials or run an action.
function body(workflow, job) {
  const section = workflow.split("\n  " + job + ":\n")[1].split(/\n  \S/)[0];
  return section.match(/run: \|\n((?:          [^\n]*\n?)+)/)[1].replace(/^          /gm, "");
}
const probe = body(ci, "before-verify");
const accept = body(ci, "accept");
const release = body(pages, "release");
const deploy = body(pages, "deploy");
const artifact = { id: 33, name: "github-pages-1", workflow_run: { id: 55 }, expired: false };
const stub = [
  'timeout() { shift; "$@"; }',
  'sleep() { :; }',
  'gh() {',
  '  case "$2" in',
  '    repos/mock/repo/git/ref/heads/main) echo "$TIP"; return "$API_EXIT" ;;',
  '    repos/mock/repo/actions/artifacts/33) echo "$ARTIFACT" ;;',
  '    *) exit 2 ;;',
  '  esac',
  '}',
  '',
].join("\n");
const temp = mkdtempSync(join(tmpdir(), "pages-ci-"));
after(() => rmSync(temp, { recursive: true, force: true }));
const output = join(temp, "output");

function execute(script, env) {
  writeFileSync(output, "");
  const result = spawnSync("bash", ["-eo", "pipefail", "-c", stub + script], {
    encoding: "utf8",
    env: {
      PATH: process.env.PATH, GITHUB_REPOSITORY: "mock/repo", GITHUB_REF: main,
      GITHUB_SHA: A, GITHUB_RUN_ATTEMPT: "1", GITHUB_RUN_ID: "55",
      GITHUB_OUTPUT: output, GITHUB_STEP_SUMMARY: "/dev/null",
      ARTIFACT: JSON.stringify(artifact), TIP: A, API_EXIT: "0", ...env,
    },
  });
  assert.ifError(result.error);
  const outputs = Object.fromEntries(read(output).split("\n")
    .filter((line) => /^[a-z]+=/.test(line)).map((line) => line.split("=")));
  if (result.status !== 0) assert.deepEqual(outputs, {}, result.stderr);
  return result.status === 0 ? outputs : null;
}
const checked = {
  ENABLED: "true", EVENT: "push", REQUIRED: "true", CHANGES: "success",
  EARLY: "success:continue", LATE: "success:continue", PLAN: "success", VERIFY: "success",
  REMAINING: "success:success", BROWSER: "success", COMPLETE: "true", DIST: "11", BENCHMARKS: "22",
};
const ordinary = { ...checked, ENABLED: "false", EARLY: "skipped:", LATE: "skipped:" };
const late = { ...checked, LATE: "success:superseded", REMAINING: "skipped:skipped",
  BROWSER: "skipped", COMPLETE: "", BENCHMARKS: "" };
const early = { ...late, EARLY: "success:superseded", LATE: "skipped:",
  VERIFY: "skipped", PLAN: "skipped", DIST: "" };
const verified = { verified: "true", superseded: "false", dist: "11", benchmarks: "22" };
const superseded = { superseded: "true" };
const packed = { PAGES_NAME: artifact.name, PAGES_ID: "33" };

test("Pages opts in only on the initial main push and guards both privileged jobs", () => {
  assert.match(ci, /check-pages-tip:\n +type: boolean\n +default: false/);
  const trigger = "github.event_name == 'push' && github.ref == 'refs/heads/main' && github.run_attempt == '1'";
  // Removing the opt-in line is the supported one-line rollback.
  const input = pages.split("\n").find((line) => line.includes("check-pages-tip:"));
  if (input) assert.equal(input.trim(), "check-pages-tip: ${{ " + trigger + " }}");
  assert.ok(ci.includes("if: &pages-push ${{ inputs.check-pages-tip == true && " + trigger + " }}"));
  assert.match(ci, /before-matrix:\n +needs: \[verify, browser-plan\]\n +if: \*pages-push[^]*?steps: \*check-tip/);
  assert.match(ci, /ENABLED: \*pages-push/);
  for (const output of ["verified", "superseded", "dist", "benchmarks"]) {
    assert.ok(ci.includes("value: ${{ jobs.accept.outputs." + output + " }}"));
    assert.ok(ci.includes(output + ": ${{ steps.accept.outputs." + output + " }}"));
  }
  assert.match(ci, /verify:\n +needs: before-verify\n +if: .*needs.before-verify.outputs.decision == 'continue'/);
  assert.match(ci, /browser-plan:\n +needs: \[changes, before-verify\]/);
  assert.match(ci, /optimization:\n +needs: \[verify, before-matrix\]\n +if: &run-verified/);
  assert.match(ci, /smoke:\n +if: \*run-verified/);
  assert.match(ci, /browser:\n +needs: \[changes, verify, browser-plan, before-matrix\]/);
  assert.equal(ci.match(/needs.before-matrix.outputs.decision == 'continue'/g).length, 2);
  const guard = "needs.quality.outputs.verified == 'true' && needs.quality.outputs.superseded == 'false'";
  for (const job of ["release", "deploy"]) {
    assert.ok(pages.split("\n  " + job + ":\n")[1].split("runs-on:")[0].includes(guard));
  }
  assert.match(pages, /'pages' \|\| github.run_id }}\n  cancel-in-progress: false/);
  assert.match(pages, /PREVIOUS: \$\{\{ github.event.before }}/);
  assert.match(pages, /PREVIOUS=\$\(git rev-parse HEAD\^1\)/);
  assert.match(pages, /Publish passing main benchmarks\n +if: steps.current.outputs.name && github.event_name == 'push'/);
  assert.match(pages, /actions\/deploy-pages@\w+[^\n]*\n +if: steps.current.outputs.publish == 'true'/);
});

test("only a successful, valid, different main SHA may stop work", () => {
  for (const TIP of [A, "", "null", "0".repeat(40), B.slice(1), B + "0", "z".repeat(40), B + "\n" + A]) {
    assert.deepEqual(execute(probe, { TIP }), { decision: "continue" });
  }
  assert.deepEqual(execute(probe, { TIP: B, API_EXIT: "1" }), { decision: "continue" });
  assert.deepEqual(execute(probe, { TIP: B }), { decision: "superseded" });
});

test("both supersession exits withhold all IDs and cannot excuse a prior failure", () => {
  for (const state of [early, late]) {
    assert.deepEqual(execute(accept, state), superseded);
    for (const patch of [{ CHANGES: "failure" }, { PLAN: "failure" }, { VERIFY: "failure" },
      { BROWSER: "failure" }, { COMPLETE: "true" }, { BENCHMARKS: "22" }, { REMAINING: "failure:skipped" },
      { ENABLED: "false" }, { EVENT: "pull_request" }, { EVENT: "merge_group" }, { GITHUB_REF: "refs/heads/dev" },
      { GITHUB_RUN_ATTEMPT: "2" }, { REQUIRED: "" }]) {
      assert.equal(execute(accept, { ...state, ...patch }), null, JSON.stringify(patch));
    }
  }
  assert.equal(execute(accept, { ...late, DIST: "" }), null);
  assert.equal(execute(accept, { ...early, DIST: "11" }), null);
});

test("missing markers, unrecognized results and anomalous skips never yield verified outputs", () => {
  assert.deepEqual(execute(accept, checked), verified);
  for (const key of Object.keys(checked)) {
    for (const value of ["", "unknown", "skipped"]) {
      assert.equal(execute(accept, { ...checked, [key]: value }), null, key);
    }
  }
  for (const patch of [{ EARLY: "success:" }, { LATE: "skipped:" }, { EARLY: "failure:superseded" },
    { LATE: "success:superseded" }, { BROWSER: "cancelled" }, { DIST: "0" }, { BENCHMARKS: "-1" },
    { COMPLETE: "false" }, { REMAINING: "success:failure" }, { REQUIRED: "false" }]) {
    assert.equal(execute(accept, { ...checked, ...patch }), null, JSON.stringify(patch));
  }
});

test("default-off, manual, PR, merge queue and scheduled checks keep the full gate", () => {
  for (const EVENT of ["push", "workflow_dispatch", "pull_request", "merge_group", "schedule"]) {
    assert.deepEqual(execute(accept, { ...ordinary, EVENT }), verified);
    const skip = { ...ordinary, EVENT, REQUIRED: "false", BROWSER: "skipped", PLAN: "skipped", COMPLETE: "" };
    assert.deepEqual(execute(accept, skip), EVENT === "pull_request" ? verified : null);
    assert.equal(execute(accept, { ...skip, PLAN: "success" }), null);
    assert.equal(execute(accept, { ...ordinary, EVENT, EARLY: "success:superseded" }), null);
  }
  for (const EARLY of ["skipped:", "success:continue"]) {
    assert.deepEqual(execute(accept, { ...ordinary, GITHUB_RUN_ATTEMPT: "2", EARLY }), verified);
  }
});

test("main reruns accept retained continue outputs only with complete verification", () => {
  // Run 51309125809, attempt 2 had EARLY=skipped:continue and LATE=skipped:.
  const rerun = { ...ordinary, GITHUB_RUN_ATTEMPT: "2", EARLY: "skipped:continue" };
  const probes = ["skipped:", "skipped:continue", "success:continue"];
  for (const EARLY of probes) {
    for (const LATE of probes) {
      assert.deepEqual(execute(accept, { ...rerun, EARLY, LATE }), verified);
    }
  }
  for (const key of ["EARLY", "LATE"]) {
    for (const value of ["skipped:superseded", "success:superseded", "failure:continue",
      "cancelled:continue", "skipped:unknown", "success:"]) {
      assert.equal(execute(accept, { ...rerun, [key]: value }), null, key + value);
    }
  }
  for (const patch of [{ GITHUB_RUN_ATTEMPT: "1" }, { EVENT: "workflow_dispatch" },
    { GITHUB_REF: "refs/heads/dev" }, { CHANGES: "failure" }, { VERIFY: "failure" },
    { REQUIRED: "false" }, { PLAN: "skipped" }, { BROWSER: "skipped" }, { COMPLETE: "" },
    { REMAINING: "failure:success" }, { REMAINING: "success:failure" }, { DIST: "" }, { BENCHMARKS: "0" }]) {
    assert.equal(execute(accept, { ...rerun, ...patch }), null, JSON.stringify(patch));
  }
});

test("invalid artifacts and unavailable final tips fail closed before and after approval", () => {
  for (const patch of [{ TIP: "null" }, { TIP: "" }, { TIP: "0".repeat(40) }, { API_EXIT: "1" }]) {
    assert.equal(execute(release, { ...checked, ...patch }), null);
    assert.equal(execute(deploy, { ...packed, ...patch }), null);
  }
  for (const patch of [{ DIST: "" }, { BENCHMARKS: "0" }, { GITHUB_REF: "refs/heads/dev" }]) {
    assert.equal(execute(release, { ...checked, ...patch }), null);
  }
  for (const patch of [{ id: 44 }, { name: "github-pages-2" }, { workflow_run: { id: 12 } },
    { expired: true }, { expired: null }, { workflow_run: null }]) {
    assert.equal(execute(deploy, { ...packed, ARTIFACT: JSON.stringify({ ...artifact, ...patch }) }), null);
  }
  assert.equal(execute(deploy, { ...packed, PAGES_ID: "" }), null);
});

function replay(sha, tips) {
  const at = (step) => ({ GITHUB_SHA: sha, TIP: tips[step] });
  for (const [step, state] of [["before-verify", early], ["before-matrix", late]]) {
    if (execute(probe, at(step)).decision === "superseded") {
      assert.deepEqual(execute(accept, state), superseded);
      return step;
    }
  }
  const ids = execute(accept, checked);
  assert.deepEqual(ids, verified);
  const site = execute(release, { ...at("release"), DIST: ids.dist, BENCHMARKS: ids.benchmarks });
  if (!site.name) return "release";
  const approved = execute(deploy, { ...at("approval"), ...packed, PAGES_NAME: site.name });
  return approved.publish === "true" ? "deploy" : "approval";
}

test("single push, A/B/C burst, old SHA arriving last, matrix and approval races", () => {
  const tips = (a, b, c, d) => ({ "before-verify": a, "before-matrix": b, release: c, approval: d });
  assert.equal(replay(A, tips(A, A, A, A)), "deploy");
  assert.equal(replay(A, tips(A, B, C, C)), "before-matrix");
  assert.equal(replay(B, tips(C, C, C, C)), "before-verify");
  assert.equal(replay(C, tips(C, C, C, C)), "deploy");
  assert.equal(replay(A, tips(C, C, C, C)), "before-verify");
  assert.equal(replay(A, tips(A, A, B, B)), "release");
  assert.equal(replay(A, tips(A, A, A, B)), "approval");
  assert.equal(replay(A, tips("", "null", A, A)), "deploy");
});

test("Pages #39, #43 and #46 replay with fixed job times and first-parent merge timestamps", () => {
  const savings = history.map((run) => {
    const tip = (time) => run.nextMerged && time >= run.nextMerged ? run.nextSha : run.sha;
    assert.ok(run.configured < run.verified && run.verified < run.matrix && run.matrix < run.release);
    assert.equal(run.packageResult, tip(run.release) === run.sha ? "success" : "skipped");
    const stage = replay(run.sha, {
      "before-verify": tip(run.configured), "before-matrix": tip(run.verified),
      release: tip(run.release), approval: tip(run.approvalCheck),
    });
    assert.equal(stage, run.expected);
    assert.equal(stage === "deploy", run.deployment === "success");
    return stage.startsWith("before-") ? run.matrixSeconds + run.otherSeconds : 0;
  });
  assert.deepEqual(savings, [10453, 0, 0]);
});
