import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const started = performance.now();
const root = fileURLToPath(new URL("../", import.meta.url));
rmSync(new URL("../.cache/mobile-smoke/metrics.json", import.meta.url), { force: true });
const result = spawnSync(process.execPath, ["node_modules/@playwright/test/cli.js", "test"], {
  cwd: root,
  env: { ...process.env, E2E_TARGET: "mobile", VITE_EXPOSE_TEST_HOOKS: "false" },
  stdio: "inherit",
});
if (result.error) throw result.error;
const elapsedMs = performance.now() - started;
mkdirSync(new URL("../.cache/mobile-smoke/", import.meta.url), { recursive: true });
writeFileSync(new URL("../.cache/mobile-smoke/duration.json", import.meta.url), JSON.stringify({ elapsedMs }) + "\n");
console.log(`Mobile smoke command elapsed: ${(elapsedMs / 1000).toFixed(2)}s`);
process.exitCode = result.status ?? 1;
