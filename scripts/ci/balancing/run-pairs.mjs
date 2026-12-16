import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { cohort, pair, score } from "./paired.mjs";

const repo = "jiangmingyang78-beep/my-codex-game1";
const workflow = "ci-e2e.yml";
const directory = ".cache/ci-pairs-" + cohort.sha;
const ledger = join(directory, "runs.json");
const gh = (...args) => execFileSync("gh", args, { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
const api = (path) => JSON.parse(gh("api", "--hostname", "github.com", "repos/" + repo + "/" + path));
const json = (file) => JSON.parse(readFileSync(file, "utf8"));
const runs = () =>
  api(
    "actions/workflows/" + workflow + "/runs?branch=main&event=workflow_dispatch&per_page=100",
  ).workflow_runs.filter((r) => r.head_sha === cohort.sha);
const get = (id) => api("actions/runs/" + id);
const save = (ids) => writeFileSync(ledger, JSON.stringify(ids) + "\n");
const row = (id) => {
  const run = get(id);
  assert.equal(run.id, id);
  assert.equal(
    run.conclusion,
    "success",
    "Stop and investigate run " + id + " (" + run.conclusion + ")",
  );
  const { jobs, total_count: n } = api("actions/runs/" + id + "/attempts/1/jobs?per_page=100");
  const { artifacts, total_count: m } = api("actions/runs/" + id + "/artifacts?per_page=100");
  assert(n === jobs.length && m === artifacts.length, "Incomplete REST page");
  const dir = mkdtempSync(join(directory, id + "-"));
  for (const prefix of ["", "control-"]) {
    gh("run", "download", String(id), "-R", repo, "-p", prefix + "timing-*-1", "-D", dir);
  }
  function read(prefix) {
    return readdirSync(dir)
      .filter((name) => name.startsWith(prefix + "timing-"))
      .map((name) => {
        const file = join(dir, name);
        const files = readdirSync(file);
        assert.equal(files.length, 1);
        const r = json(join(file, files[0]));
        assert.equal(name, prefix + "timing-" + r.shard + "-1");
        return r;
      });
  }
  return pair({ run, jobs, artifacts, native: read("control-"), balanced: read("") });
};

async function launch(ids) {
  assert.equal(api("git/ref/heads/main").object.sha, cohort.sha, "Main changed. Revalidate inventory.");
  const before = runs();
  assert(
    before.every((r) => r.status === "completed"),
    "Another manual trial is active",
  );
  const known = new Set(before.map((r) => r.id));
  // Persist intent before POST. Never retry an ambiguous dispatch on restart.
  save([...ids, "pending"]);
  gh("workflow", "run", workflow, "-R", repo, "--ref", "main", "-f", "mode=paired", "-f", "parts=6");
  for (let tries = 0; tries < 24; tries++) {
    await sleep(5000);
    const fresh = runs().filter((r) => !known.has(r.id));
    if (!fresh.length) continue;
    assert.equal(fresh.length, 1, "Ambiguous dispatch. Inspect Actions and reconcile ledger.");
    return fresh[0].id;
  }
  throw new Error("Dispatch unconfirmed. Inspect Actions before reconciling the ledger.");
}

const [mode, ...args] = process.argv.slice(2);
assert(["review", "dispatch"].includes(mode), "Choose review RUN_ID... or dispatch");
mkdirSync(directory, { recursive: true });
const ids = mode === "review" ? args.map(Number) : existsSync(ledger) ? json(ledger) : [];
assert(
  ids.every((id) => Number.isSafeInteger(id) && id > 0) && new Set(ids).size === ids.length,
  "Duplicate or pending run. Reconcile " + ledger + " with Actions before continuing.",
);
const pairs = [];
while (pairs.length < ids.length || (mode === "dispatch" && pairs.length < 10)) {
  if (pairs.length === ids.length) {
    const id = await launch(ids);
    ids.push(id);
    save(ids);
  }
  const id = ids[pairs.length];
  console.log("https://github.com/" + repo + "/actions/runs/" + id);
  if (mode === "dispatch") {
    while (get(id).status !== "completed") await sleep(60000);
  }
  const result = row(id);
  pairs.push(result);
  writeFileSync(join(directory, id + ".json"), JSON.stringify(result, null, 2) + "\n");
  console.log(result);
}
const result = score(pairs);
console.log(result);
if (!result.pass) process.exitCode = 1;
