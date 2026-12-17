// Run locally in a disposable checkout with production dist and Chromium installed.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { readSelection } from "../../plan-browser-matrix.mjs";

assert(!process.env.GITHUB_ACTIONS && !process.env.E2E_BASE_URL, "Local Vite preview required");
const files = ["alderlight-glow-worm", "garden-centers", "restart-description"]
  .map((name) => "forest-" + name + ".smoke.spec.ts");
mkdirSync(".cache", { recursive: true });
const root = mkdtempSync(".cache/batch-cost-");
const timing = "ci-timings/production-0-1.json";
let launch = 0;
function run(selection) {
  const path = root + "/" + ++launch;
  assert(!existsSync(timing), "Unexpected previous benchmark timing");
  writeFileSync(path + ".txt", selection.join("\n") + "\n");
  const start = performance.now();
  const result = spawnSync("pnpm", ["exec", "playwright", "test", "--test-list=" + path + ".txt",
    "--forbid-only", "--workers=1", "--retries=0", "--output=" + path + "-results",
    "--reporter=list,github,html,./scripts/ci/playwright-timing-reporter.mjs,json"], {
    encoding: "utf8", env: { ...process.env, CI: "true", CI_SHARD: "production-0", GITHUB_RUN_ATTEMPT: "1",
      E2E_TARGET: "production", PLAYWRIGHT_HTML_OPEN: "never", PLAYWRIGHT_HTML_OUTPUT_DIR: path + "-html",
      PLAYWRIGHT_JSON_OUTPUT_NAME: path + ".json" },
  });
  const wall = performance.now() - start;
  if (existsSync(timing)) renameSync(timing, path + "-timing.json");
  if (result.error) throw result.error;
  assert.equal(result.status, 0, result.stderr + result.stdout);
  const rows = readSelection(JSON.parse(readFileSync(path + ".json", "utf8")), true);
  assert.deepEqual(rows.map((r) => r.file).sort(), selection.map((f) => "tests/e2e/" + f));
  const report = JSON.parse(readFileSync(path + "-timing.json", "utf8"));
  assert.equal(report.tests.length, rows.length);
  const body = report.tests.reduce((sum, t) => sum + t.duration, 0);
  console.log({ launch, wall, body });
  return { wall, body, ids: rows.map((r) => r.id) };
}

const expected = run(files).ids.sort(); // Warm both Playwright discovery and Vite caches.
const costs = [];
for (const splitFirst of [false, true, true, false]) {
  const arms = {};
  for (const split of [splitFirst, !splitFirst]) {
    const runs = split ? files.map((file) => run([file])) : [run(files)];
    assert.deepEqual(runs.flatMap((r) => r.ids).sort(), expected);
    arms[split ? "three" : "one"] = runs.reduce((sum, r) => sum + r.wall, 0);
  }
  const extraSeconds = (arms.three - arms.one) / 2000;
  costs.push(extraSeconds);
  console.log({ ...arms, extraSeconds });
}
costs.sort((a, b) => a - b);
console.log({ medianExtraSeconds: (costs[1] + costs[2]) / 2, root });
