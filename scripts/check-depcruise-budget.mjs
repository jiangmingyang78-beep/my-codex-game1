import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const budgetPath = "scripts/depcruise-budget.json";
const baselineRef = process.argv[2];

function readBudget(json) {
  const { warnings } = JSON.parse(json);
  if (!Number.isSafeInteger(warnings) || warnings < 0) {
    throw new Error("Dependency warning budget must be a non-negative integer.");
  }
  return warnings;
}

const budget = readBudget(readFileSync(new URL("../" + budgetPath, import.meta.url), "utf8"));
if (baselineRef) {
  const tree = execFileSync("git", [
    "ls-tree", "--full-tree", "--name-only", baselineRef, "--", budgetPath,
  ], { cwd: root, encoding: "utf8" }).trim();
  if (tree) {
    const previous = readBudget(execFileSync("git", [
      "show", `${baselineRef}:${budgetPath}`,
    ], { cwd: root, encoding: "utf8" }));
    if (budget > previous) {
      throw new Error(`Dependency warning budget increased from ${previous} to ${budget}.`);
    }
  }
}

const cli = fileURLToPath(new URL("../node_modules/dependency-cruiser/bin/dependency-cruiser.mjs", import.meta.url));
const result = spawnSync(process.execPath, [
  cli, "src/frontend/src", "--config", ".dependency-cruiser.cjs", "--output-type", "json",
], { cwd: root, encoding: "utf8", maxBuffer: 16 * 1024 * 1024 });
if (result.error) throw result.error;
if (result.stderr) process.stderr.write(result.stderr);
if (result.status === null || !result.stdout.trim()) {
  throw new Error(`Dependency cruiser did not return a report (exit ${result.status}).`);
}

const { summary } = JSON.parse(result.stdout);
const { error, warn, violations } = summary;
if (!Number.isSafeInteger(error) || !Number.isSafeInteger(warn)) {
  throw new Error("Dependency report is missing severity totals.");
}

console.log(`Dependency budget: ${error} errors, ${warn}/${budget} warnings.`);
if (result.status !== 0 || error !== 0 || warn > budget) {
  for (const { from, to, rule } of violations) {
    console.error(`${rule.severity} ${rule.name}: ${from} -> ${to}`);
  }
  process.exitCode = 1;
}
