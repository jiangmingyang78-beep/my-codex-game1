import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { appendFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { relative } from "node:path";
import { pathToFileURL } from "node:url";
import { checkBrowserImage, discover, planBrowserMatrix, readSelection } from "../../plan-browser-matrix.mjs";
import { balance } from "./history.mjs";

const directory = ".cache/shard-plan";
const json = (path) => JSON.parse(readFileSync(path, "utf8"));
const ids = (rows) => rows.map((row) => row.id);
const fingerprint = (rows) => createHash("sha256").update(JSON.stringify(ids(rows).sort())).digest("hex");

export function assertExecution(report, digest) {
  assert.equal(fingerprint(readSelection(report, true)), digest, "Execution differs from verified shard");
}

export function candidate(parts, rows, bins, list = discover, output = directory) {
  const groups = Map.groupBy(rows, (row) => row.file);
  const digests = [];
  mkdirSync(output, { recursive: true });
  const matrix = planBrowserMatrix(parts, (target, shard) => {
    if (target === "visual-snapshots") return ids(list(target, ["--update-snapshots=none"]));
    if (!shard) return ids(rows);
    const index = Number(shard.split("/")[0]);
    const path = output + "/production-" + index + ".txt";
    const { files } = bins[index - 1];
    const names = files.map((file) => relative("tests/e2e", file).replaceAll("\\", "/"));
    writeFileSync(path, names.join("\n") + "\n");
    const selected = list(target, ["--test-list=" + path]);
    const digest = fingerprint(files.flatMap((file) => groups.get(file)));
    assert.equal(fingerprint(selected), digest, "Selection differs from planned files in " + shard);
    digests.push(digest);
    return ids(selected);
  });
  for (const [index, digest] of digests.entries()) {
    Object.assign(matrix.include[index], { shard: "", digest });
  }
  return matrix;
}

function announce(message) {
  console.log(message);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, message + "\n");
}

function plan(parts, mode) {
  assert([6, 12].includes(parts) && ["balanced", "paired"].includes(mode), "Invalid manual experiment");
  const rows = discover("production");
  const files = [...new Set(rows.map((row) => row.file))];
  let allocation;
  try {
    allocation = balance(files, parts, json(new URL("./weights-" + parts + ".json", import.meta.url)));
  } catch (error) {
    const reason = error.code === "ENOENT" ? "No reviewed " + parts + "-shard weights" : error.message.split("\n")[0];
    announce("Falling back to native for the entire run: " + reason);
    return planBrowserMatrix(parts);
  }
  // Coverage and discovery failures are fatal, even when a native control was requested.
  const matrix = candidate(parts, rows, allocation.bins);
  announce(mode + " plan, imputed files: " + (100 * allocation.missing).toFixed(2) + "%");
  if (mode === "paired") {
    const control = planBrowserMatrix(parts).include.slice(0, parts);
    matrix.include.push(...control.map((row) => ({ ...row, control: true })));
  }
  return matrix;
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [, , command, mode] = process.argv;
  if (command === "check") {
    assertExecution(json(".cache/shard-results.json"), mode);
  } else {
    checkBrowserImage(
      readFileSync(".github/workflows/ci-e2e.yml", "utf8"),
      createRequire(import.meta.url)("@playwright/test/package.json").version,
    );
    const matrix = plan(Number(command), mode);
    console.table(matrix.include);
    if (process.env.GITHUB_OUTPUT) {
      const primary = { include: matrix.include.filter((row) => !row.control) };
      const lines = ["matrix=" + JSON.stringify(primary), "balanced=" + Boolean(primary.include[0].digest)];
      if (primary.include.length !== matrix.include.length) lines.push("paired=" + JSON.stringify(matrix));
      appendFileSync(process.env.GITHUB_OUTPUT, lines.join("\n") + "\n");
    }
  }
}
