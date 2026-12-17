// Branch-only experiment. A lost worker after launch must fail the run, never requeue.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { appendFileSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { discover, readSelection } from "../../plan-browser-matrix.mjs";

const files = ["alderlight-glow-worm", "garden-centers", "restart-description",
  "frostbrindle-clearwing", "shoal-bank-reach", "woodland-legacy-progress"]
  .map((name) => "tests/e2e/forest-" + name + ".smoke.spec.ts");
const filter = (file) => file.replaceAll(".", "\\.") + "$";
const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const prefix = "probe-" + process.env.GITHUB_RUN_ATTEMPT + "-";

function plan() {
  const rows = discover("production", files.map(filter));
  assert.deepEqual(rows.map((r) => r.file).sort(), files.toSorted());
  assert.equal(new Set(rows.map((r) => r.id)).size, files.length);
  writeFileSync("plan.json", JSON.stringify(files.map((f) => rows.find((r) => r.file === f))));
}

function execute(i, expected) {
  const cli = createRequire(import.meta.url).resolve("@playwright/test/cli");
  const path = "batch-" + i;
  const env = { ...process.env, E2E_TARGET: "production", PLAYWRIGHT_JSON_OUTPUT_NAME: path + ".json",
    PLAYWRIGHT_HTML_OUTPUT_DIR: path + "-html", PLAYWRIGHT_HTML_OPEN: "never" };
  delete env.ACTIONS_RUNTIME_TOKEN;
  delete env.GITHUB_TOKEN;
  const result = spawnSync(process.execPath, [cli, "test", filter(files[i]), "--workers=1",
    "--retries=0", "--forbid-only", "--reporter=list,github,html,json", "--output=" + path],
  { env, stdio: "inherit" });
  assert.equal(result.status, 0, "Playwright failed for " + files[i]);
  const report = json(path + ".json");
  assert.deepEqual(readSelection(report, true), [expected]);
  const durations = [];
  function visit(suite) {
    for (const spec of suite.specs ?? []) for (const test of spec.tests) durations.push(test.results[0].duration);
    for (const child of suite.suites ?? []) visit(child);
  }
  visit(report);
  assert.equal(durations.length, 1);
  return durations[0];
}

async function worker(owner) {
  assert(["fault", "a", "b"].includes(owner));
  if (owner !== "fault") assert.equal(process.env.PRELAUNCH_EXIT, "86");
  const { default: artifacts } = await import(join(process.env.RUNNER_TEMP, "probe-tools/node_modules/@actions/artifact/lib/artifact.js"));
  const expected = json("plan.json");
  const results = [];
  let start = performance.now();
  let conflicts = 0;
  for (const [i, file] of files.entries()) {
    assert.equal(expected[i].file, file);
    // Only the supervised pre-launch exit can authorize a second claim for batch 0.
    const name = i === 0 && owner !== "fault" ? "resume-0" : "claim-" + i;
    const path = name + ".json";
    writeFileSync(path, JSON.stringify({ owner, i }));
    try {
      await artifacts.uploadArtifact(prefix + name, [path], ".", { retentionDays: 1 });
    } catch (error) {
      if (owner === "fault" || !/\(409\) Conflict/.test(error.message)) throw error;
      conflicts++;
      continue;
    }
    if (owner === "fault") process.exit(86); // no Playwright invocation in this process
    const claimed = performance.now();
    const body = execute(i, expected[i]);
    const elapsed = performance.now() - start;
    const row = { owner, i, id: expected[i].id, conflicts, claim: claimed - start, body, elapsed };
    console.log(JSON.stringify(row));
    results.push(row);
    start = performance.now();
    conflicts = 0;
  }
  writeFileSync(owner + ".json", JSON.stringify({ results, drain: performance.now() - start, conflicts }));
}

function verify() {
  const dir = "evidence";
  const expected = json("plan.json");
  const evidence = (name) => json(join(dir, name + ".json"));
  assert.deepEqual(evidence("claim-0"), { owner: "fault", i: 0 });
  const workers = ["a", "b"].map((owner) => {
    const data = evidence(owner);
    assert(data.results.length && data.results.every((row) => row.owner === owner));
    return data;
  });
  const rows = workers.flatMap((w) => w.results).sort((a, b) => a.i - b.i);
  const check = (actual) => {
    assert.deepEqual(actual.map((r) => r.i), files.map((_, i) => i));
    assert.deepEqual(actual.map((r) => r.id), expected.map((r) => r.id));
    for (const { owner, i } of actual) assert.deepEqual(evidence(i ? "claim-" + i : "resume-0"), { owner, i });
  };
  check(rows);
  assert.throws(() => check(rows.slice(1))); // missing completion after a claim
  assert.throws(() => check([...rows, rows[0]]));
  assert.equal(readdirSync(dir).length, files.length + 3);
  const timings = rows.map((r) => ({ ...r, overhead: r.elapsed - r.body }));
  console.table(timings);
  console.log("End of queue", workers.map(({ drain, conflicts }) => ({ drain, conflicts })));
  const lines = ["### Queue probe (ms)", "Batch | Worker | Conflicts | Claim | Test | Wall | Wall minus test",
    "---|---|---|---|---|---|---", ...timings.map((r) =>
      [r.i, r.owner, r.conflicts, ...[r.claim, r.body, r.elapsed, r.overhead].map(Math.round)].join(" | "))];
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n") + "\n");
  assert(timings.every((r) => r.overhead <= 12000), "Batch overhead exceeded 12 seconds");
}

const [, , command, owner] = process.argv;
if (command === "plan") plan();
else if (command === "worker") await worker(owner);
else if (command === "verify") verify();
else throw new Error("Unknown queue probe command");
