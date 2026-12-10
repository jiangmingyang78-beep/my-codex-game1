import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

const root = fileURLToPath(new URL("../", import.meta.url));
const budgetFile = "scripts/bundle-budget.json";
const metrics = ["totalGzipBytes", "maxJsGzipBytes"];

export function measureBundle(assets) {
  const files = readdirSync(assets, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => ({
      name: entry.name,
      gzipBytes: gzipSync(readFileSync(join(entry.parentPath, entry.name)), { level: 9 }).length,
    }));
  const js = files.filter((file) => file.name.endsWith(".js"))
    .sort((a, b) => b.gzipBytes - a.gzipBytes || a.name.localeCompare(b.name));
  if (!js.length) throw new Error("No built JavaScript assets. Run pnpm build first.");
  return {
    totalGzipBytes: files.reduce((sum, file) => sum + file.gzipBytes, 0),
    maxJsGzipBytes: js[0].gzipBytes,
    largestJsChunk: js[0].name,
    js,
  };
}

export function checkBudget(current, limits, label) {
  for (const key of metrics) {
    if (!Number.isSafeInteger(limits[key]) || limits[key] <= 0)
      throw new Error(`Invalid bundle budget: ${key}`);
    if (current[key] > limits[key])
      throw new Error(`${label}: ${key} ${current[key]} exceeds ${limits[key]} bytes.`);
  }
}

function main() {
  const args = process.argv.slice(2);
  const report = measureBundle(join(root, "src/frontend/dist/assets"));
  console.log(JSON.stringify(report, null, 2));
  const limits = JSON.parse(readFileSync(join(root, budgetFile), "utf8"));
  const baselineRef = args.find((arg) => !arg.startsWith("--"));
  if (baselineRef) {
    const exists = execFileSync("git", ["ls-tree", "--name-only", baselineRef, "--", budgetFile],
      { cwd: root, encoding: "utf8" }).trim();
    if (exists) {
      const previous = JSON.parse(execFileSync("git", ["show", `${baselineRef}:${budgetFile}`],
        { cwd: root, encoding: "utf8" }));
      checkBudget(limits, previous, "Budget ratchet cannot increase");
    }
  }
  checkBudget(report, limits, "Bundle budget");
  if (args.includes("--update-baseline")) {
    // A fixed KiB boundary absorbs commit/base URL string variation across CI builds.
    const tightened = Object.fromEntries(metrics.map((key) => [key, Math.min(Math.ceil(report[key] / 1024) * 1024, limits[key])]));
    writeFileSync(join(root, budgetFile), JSON.stringify(tightened, null, 2) + "\n");
  }
  console.log("Bundle gzip budget passed (dist/assets, including copied public/assets, gzip level 9).");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
