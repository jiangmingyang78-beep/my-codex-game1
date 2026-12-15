import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { analyze } from "./analyze.mjs";
import { markdown } from "./markdown.mjs";

const repository = "jiangmingyang78-beep/my-codex-game1";

function api(path, paginate) {
  const args = ["api", "--hostname", "github.com", "repos/" + repository + "/" + path];
  if (paginate) args.push("--paginate", "--slurp");
  return JSON.parse(execFileSync("gh", args, { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 }));
}

function online(id, attempt, get) {
  const path = "actions/runs/" + id;
  const run = get(attempt ? path + "/attempts/" + attempt : path);
  const pages = [];
  for (let n = 1; n <= run.run_attempt; n++) {
    const result = get(path + "/attempts/" + n + "/jobs?per_page=100", true);
    for (const page of result) pages.push({ ...page, jobs: page.jobs.map((job) => ({
      ...job, run_attempt: job.run_attempt ?? n,
    })) });
  }
  return { run, pages };
}

function read(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}

function readTimings(path) {
  if (!path) return [];
  if (!statSync(path).isDirectory()) return [read(path)].flat();
  return readdirSync(path, { recursive: true }).filter((name) => name.endsWith(".json"))
    .flatMap((name) => read(join(path, name)));
}

export function main(args, get = api) {
  const options = Object.fromEntries(["run-id", "attempt", "input", "timings", "out"].map((k) => [k, { type: "string" }]));
  const { "run-id": id, attempt, input, timings, out = "ci-timeline" } = parseArgs({ args, options }).values;
  if ((!id && !input) || [id, attempt].some((v) => v !== undefined && !/^[1-9]\d*$/.test(v))) {
    throw new Error("Supply --run-id ID or --input FILE and optionally --attempt NUMBER");
  }
  const reports = readTimings(timings);
  const data = input ? read(input) : online(id, attempt, get);
  const { run } = data;
  if ((id && String(run.id) !== id) || (attempt && String(run.run_attempt) !== attempt) ||
    (run.repository && run.repository.full_name !== repository)) throw new Error("Run identity mismatch");
  const result = analyze(data, reports);
  mkdirSync(out, { recursive: true });
  const json = JSON.stringify(result, (_, v) => v ?? "unknown", 2);
  writeFileSync(join(out, "timeline.json"), json + "\n");
  writeFileSync(join(out, "timeline.md"), markdown(result));
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) main(process.argv.slice(2));
