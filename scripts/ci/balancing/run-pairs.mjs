import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { cohort, observeJobs, pair, score } from "./paired.mjs";

const repo = "jiangmingyang78-beep/my-codex-game1";
const directory = ".cache/ci-pairs-" + cohort.sha;
const gh = (...args) => execFileSync("gh", args, { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 });
const api = (path) => JSON.parse(gh("api", "--hostname", "github.com", "repos/" + repo + "/" + path));
const json = (file) => JSON.parse(readFileSync(file, "utf8"));
const row = (id) => {
  const run = api("actions/runs/" + id);
  assert.equal(run.id, id);
  const { jobs, total_count: n } = api("actions/runs/" + id + "/attempts/1/jobs?per_page=100");
  const { artifacts, total_count: m } = api("actions/runs/" + id + "/artifacts?per_page=100");
  assert(n === jobs.length && m === artifacts.length, "Incomplete REST page");
  observed.push(observeJobs(run, jobs, artifacts));
  assert.equal(run.conclusion, "success", "Failed run " + id);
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

// Registered before outcomes were known. A fresh checkout must not dispatch another ten.
const registered = [
  49752288412, 49752914290, 49752950652, 49753010312, 49753025733, 49753041569, 49753107934, 49753126146,
  49753140178, 49753155733,
];
const [mode, ...args] = process.argv.slice(2);
assert.equal(mode, "review", "This closed batch only supports read-only review");
mkdirSync(directory, { recursive: true });
const ids = args.length ? args.map(Number) : registered;
assert.deepEqual([...ids].sort(), [...registered].sort(), "Review the complete registered batch once");
const observed = [];
const pairs = [];
const rejected = [];
for (const id of ids) {
  console.log("https://github.com/" + repo + "/actions/runs/" + id);
  try {
    const result = row(id);
    writeFileSync(join(directory, id + ".json"), JSON.stringify(result, null, 2) + "\n");
    pairs.push(result);
    console.log(result);
  } catch (error) {
    rejected.push(id);
    console.error(id, error.message);
  }
}
if (observed.length === registered.length) {
  const { max, sum } = score(observed);
  console.log("Whole batch including failures (descriptive only)", { max, sum });
}
const result = score(pairs);
const pass = result.pass && !rejected.length;
console.log({ ...result, rejected, pass });
if (!pass) process.exitCode = 1;
