import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const frontend = fileURLToPath(new URL("../src/frontend/", import.meta.url));
const require = createRequire(join(frontend, "package.json"));
const compiler = join(dirname(require.resolve("typescript/package.json")), "bin/tsc");
const version = require("typescript/package.json").version;
const started = performance.now();

const projects = ["tsconfig.json", "tsconfig.simulation.json"];
const results = await Promise.all(projects.map((project) => new Promise((resolve, reject) => {
  const before = performance.now();
  const proc = spawn(process.execPath, [
    compiler, "--project", project, "--noEmit", "--incremental", "false",
  ], { cwd: frontend, stdio: "inherit" });
  proc.once("error", reject);
  proc.once("close", (code) => resolve({ project, ms: performance.now() - before, exitCode: code ?? 1 }));
})));
console.log(JSON.stringify({ version, elapsedMs: performance.now() - started, projects: results }, null, 2));
if (results.some(({ exitCode }) => exitCode !== 0)) process.exitCode = 1;
