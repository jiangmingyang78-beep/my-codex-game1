import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const dist = fileURLToPath(new URL("../src/frontend/dist/", import.meta.url));
for (const name of ["index.html", "survival.html", "forest-edge.html"]) {
  if (!statSync(join(dist, name)).size) throw new Error(`Empty build entry: ${name}`);
}

const testHooks = /__EMBERWOOD_TEST__|installTestHooks|uninstallTestHooks/;
for (const entry of readdirSync(dist, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !/\.(?:html|js|mjs|map)$/.test(entry.name)) continue;
  const path = join(entry.parentPath, entry.name);
  if (testHooks.test(readFileSync(path, "utf8"))) {
    throw new Error(`Production build exposes a test hook: ${path}`);
  }
}
console.log("All three production entry points exist and the test hooks are absent.");
