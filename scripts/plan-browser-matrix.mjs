import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";

export function checkBrowserImage(workflow, version) {
  const tag = workflow.match(/^\s*image:\s*mcr\.microsoft\.com\/playwright:v([\d.]+)-noble\s*$/m);
  assert.equal(tag?.[1], version, "Align the CI browser image with @playwright/test");
}

export function discover(target, selection = []) {
  const cli = createRequire(import.meta.url).resolve("@playwright/test/cli");
  const args = [cli, "test", "--list", "--forbid-only", "--reporter=json"];
  args.push("--workers=1", "--retries=0", ...selection);
  const result = spawnSync(process.execPath, args, {
    encoding: "utf8",
    env: { ...process.env, CI: "true", E2E_TARGET: target },
    maxBuffer: 32 * 1024 * 1024,
  });

  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(result.stderr || result.stdout || "Playwright discovery failed");
  }
  return readSelection(JSON.parse(result.stdout));
}

// The discovery and execution JSON reporters expose the same spec/project identity.
// The separate timing reporter has its own IDs, used only to reject duplicate results.
export function readSelection(report, requireResults = false) {
  const rows = [];
  function visit({ suites = [], specs = [] }) {
    for (const spec of specs) {
      const file = relative(process.cwd(), resolve(report.config.rootDir, spec.file)).split(sep).join("/");
      for (const test of spec.tests) {
        if (requireResults) {
          assert(test.results?.length === 1 && test.results[0].status === "passed" &&
            test.results[0].retry === 0, "Missing, skipped or retried test in " + file);
        }
        rows.push({ file, id: spec.id + "/" + test.projectId });
      }
    }
    for (const suite of suites) visit(suite);
  }
  visit(report);
  return rows;
}

function listTests(target, shard) {
  const selection = shard ? ["--shard=" + shard] : target === "visual-snapshots" ? ["--update-snapshots=none"] : [];
  return discover(target, selection).map((row) => row.id);
}

// Use Playwright's own file grouping. Equal totals alone can hide a missing test.
export function planBrowserMatrix(parts, list = listTests) {
  assert(Number.isInteger(parts) && parts > 0 && parts < 256, "Invalid shard count");
  const all = list("production");
  const production = new Set(all);
  const visual = list("visual-snapshots");
  assert.equal(production.size, all.length, "Duplicate production test");
  assert.equal(new Set(visual).size, visual.length, "Duplicate visual test");
  assert(production.size > 0 && visual.length > 0, "Empty browser suite");
  assert(!visual.some((id) => production.has(id)), "Visual and production suites overlap");
  const include = [];
  for (let index = 1; index <= parts; index++) {
    const shard = index + "/" + parts;
    const ids = list("production", shard);
    assert(ids.length > 0, "Empty shard " + shard);
    for (const id of ids) {
      assert(production.delete(id), "Unexpected or repeated test in shard " + shard + ": " + id);
    }
    include.push({ id: "production-" + index, target: "production", shard, count: ids.length });
  }
  assert.equal(production.size, 0, "Missing tests: " + [...production].slice(0, 5).join(", "));
  include.push({ id: "visual-snapshots", target: "visual-snapshots", shard: "", count: visual.length });
  return { include };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  checkBrowserImage(
    readFileSync(new URL("../.github/workflows/ci-e2e.yml", import.meta.url), "utf8"),
    createRequire(import.meta.url)("@playwright/test/package.json").version,
  );
  const matrix = planBrowserMatrix(Number(process.argv[2]));
  console.table(matrix.include);
  if (process.env.GITHUB_OUTPUT) {
    appendFileSync(process.env.GITHUB_OUTPUT, "matrix=" + JSON.stringify(matrix) + "\n");
  }
}
