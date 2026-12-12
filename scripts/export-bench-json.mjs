import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const root = fileURLToPath(new URL("../", import.meta.url));

function measureJavaScript() {
  for (const directory of ["src/frontend/dist", "dist"]) {
    const path = join(root, directory);
    if (!statSync(path, { throwIfNoEntry: false })?.isDirectory()) continue;
    const sizes = readdirSync(path, { recursive: true, withFileTypes: true })
      .filter((file) => file.isFile() && /\.[cm]?js$/.test(file.name))
      .map((file) => gzipSync(readFileSync(join(file.parentPath, file.name)), { level: 9 }).length);
    if (sizes.length === 0) continue;
    return {
      path,
      metrics: [
        { name: "bundle-max-single-js-gzip", unit: "KB", value: Math.max(...sizes) / 1024 },
        { name: "bundle-total-js-gzip", unit: "KB", value: sizes.reduce((sum, size) => sum + size, 0) / 1024 },
      ],
    };
  }
  throw new Error("No built JavaScript in src/frontend/dist or dist. Run the production build first.");
}

function measurePerformance(buildPath) {
  const candidates = [
    { script: "scripts/bench-sim.mjs", args: ["--no-profile"], prefix: "simulation-tick" },
    { script: "scripts/check-runtime-perf.mjs", args: [`--dist=${buildPath}`], prefix: "browser-steady-frame" },
  ];
  const benchmark = candidates.find(({ script }) => statSync(join(root, script), { throwIfNoEntry: false })?.isFile());
  if (!benchmark) throw new Error("No supported simulation or browser benchmark script was found.");

  const { script, args, prefix } = benchmark;
  const report = JSON.parse(execFileSync(process.execPath, ["--expose-gc", script, ...args], {
    cwd: root,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  }));
  const summary = report.steady ?? report;
  const percentile = Number.isFinite(summary.p95Ms) ? "p95" : "median";
  const value = percentile === "p95" ? summary.p95Ms : summary.medianMs;
  if (!Number.isFinite(value) || value <= 0) {
    throw new Error(`${script} did not report a positive p95Ms or medianMs.`);
  }
  return { name: `${prefix}-${percentile}`, unit: "ms", value };
}

const build = measureJavaScript();
console.log(JSON.stringify([...build.metrics, measurePerformance(build.path)], null, 2));
