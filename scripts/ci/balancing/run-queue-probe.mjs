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

// GitHub permits identical artifact names across jobs. Only the broker grants work.
// Every message has a single writer. A missing or ambiguous grant stops the run.
async function channel() {
  const { default: artifacts } = await import(join(process.env.RUNNER_TEMP, "probe-tools/node_modules/@actions/artifact/lib/artifact.js"));
  const send = async (name, path, data) => {
    writeFileSync(path, JSON.stringify(data));
    await artifacts.uploadArtifact(name, [path], ".", { retentionDays: 1 });
  };
  const wait = async (matches) => {
    const deadline = performance.now() + 180000;
    while (performance.now() < deadline) {
      const { artifacts: messages } = await artifacts.listArtifacts();
      const found = messages.map((m) => m.name).filter(matches);
      if (found.length) return found;
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
    throw new Error("Queue message timeout");
  };
  return { send, wait };
}

const request = (owner, seq) => "ready-" + process.env.GITHUB_RUN_ATTEMPT + "-" + owner + "-" + seq;
const grant = (owner, seq) => prefix + "grant-" + owner + "-" + seq + "-";

async function broker() {
  assert.equal(process.env.PRELAUNCH_EXIT, "86");
  const { send, wait } = await channel();
  const next = new Map([["a", 0], ["b", 0]]);
  for (let i = 0; i < files.length; i++) {
    const ready = new Map([...next].map(([owner, seq]) => [request(owner, seq), owner]));
    const [name] = await wait((key) => ready.has(key));
    const owner = ready.get(name);
    const seq = next.get(owner);
    await send(grant(owner, seq) + i, (i ? "claim-" + i : "resume-0") + ".json", { owner, i, seq });
    next.set(owner, seq + 1);
  }
  // Only the worker holding the next sequence number can consume its stop.
  for (const [owner, seq] of next) await send(grant(owner, seq) + "stop", owner + "-stop.json", { seq });
}

async function worker(owner) {
  assert(["fault", "a", "b"].includes(owner));
  const { send, wait } = await channel();
  if (owner === "fault") {
    await send(prefix + "claim-0", "claim-0.json", { owner, i: 0 });
    process.exit(86); // Never launch a test on this path.
  }
  const expected = json("plan.json");
  const results = [];
  for (let seq = 0; seq <= files.length; seq++) {
    const start = performance.now();
    await send(request(owner, seq), "ready.json", { owner, seq });
    const key = grant(owner, seq);
    const matches = await wait((name) => name.startsWith(key));
    assert.equal(matches.length, 1);
    const batch = matches[0].slice(key.length);
    if (batch === "stop") {
      writeFileSync(owner + ".json", JSON.stringify({ results, drain: performance.now() - start }));
      return;
    }
    const i = Number(batch);
    assert(files[i] && expected[i].file === files[i] && !results.some((r) => r.i === i));
    const claim = performance.now() - start;
    const body = execute(i, expected[i]);
    const row = { owner, i, seq, id: expected[i].id, claim, body, elapsed: performance.now() - start };
    console.log(JSON.stringify(row));
    results.push(row);
  }
  throw new Error("Missing stop");
}

function verify() {
  const dir = "evidence";
  const expected = json("plan.json");
  const evidence = (name) => json(join(dir, name + ".json"));
  assert.deepEqual(evidence("claim-0"), { owner: "fault", i: 0 });
  const workers = ["a", "b"].map((owner) => {
    const data = evidence(owner);
    assert(data.results.length && data.results.every((row, seq) => row.owner === owner && row.seq === seq));
    assert.equal(evidence(owner + "-stop").seq, data.results.length);
    return data;
  });
  const rows = workers.flatMap((w) => w.results).sort((a, b) => a.i - b.i);
  const check = (actual) => {
    assert.deepEqual(actual.map((r) => r.i), files.map((_, i) => i));
    assert.deepEqual(actual.map((r) => r.id), expected.map((r) => r.id));
    for (const { owner, i, seq } of actual) {
      assert.deepEqual(evidence(i ? "claim-" + i : "resume-0"), { owner, i, seq });
    }
  };
  check(rows);
  assert.throws(() => check(rows.slice(1))); // missing completion after a claim
  assert.throws(() => check([...rows, rows[0]]));
  assert.equal(readdirSync(dir).length, files.length + 5);
  const timings = rows.map((r) => ({ ...r, overhead: r.elapsed - r.body }));
  console.table(timings);
  console.log("End of queue", workers.map((w) => w.drain));
  const lines = ["### Queue probe (ms)", "Batch | Worker | Sequence | Claim | Test | Wall | Wall minus test",
    "---|---|---|---|---|---|---", ...timings.map((r) =>
      [r.i, r.owner, r.seq, ...[r.claim, r.body, r.elapsed, r.overhead].map(Math.round)].join(" | "))];
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join("\n") + "\n");
  assert(timings.every((r) => r.overhead <= 12000), "Batch overhead exceeded 12 seconds");
}

const [, , command, owner] = process.argv;
if (command === "plan") plan();
else if (command === "broker") await broker();
else if (command === "worker") await worker(owner);
else if (command === "verify") verify();
else throw new Error("Unknown queue probe command");
