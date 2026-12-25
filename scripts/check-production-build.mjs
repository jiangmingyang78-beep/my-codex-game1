import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { checkProductionModules } from "./production-modules.mjs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const dist = fileURLToPath(new URL("../src/frontend/dist/", import.meta.url));
for (const name of ["index.html", "survival.html", "forest-edge.html"]) {
  if (!statSync(join(dist, name)).size) throw new Error(`Empty build entry: ${name}`);
}

// Separate immutable Tidal geometry and topography from the JS/CSS budget.
for (const [file, digest] of [["topography.f64","2c8ee2411a19687b0cfe2d851f4a4750739ecf0ae7c7f3b08b03e78f7ad680b3"],["valley-9ece12d93f93.bin","9ece12d93f9347e955e5e71b474e85340c99a11f0737b70e955111858c9f93ba"]]) {
  const bytes = readFileSync(join(dist, "tidal", file));
  if (createHash("sha256").update(bytes).digest("hex") !== digest)
    throw new Error("Tidal asset mismatch: " + file);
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

// Check disabled slices in lazy chunks too. Short place names are shared with camp.
const markers = new Set([
  "mechWeapons.json", "canalHook", "woodBell", "emberWick",
  "Canal hook · Pull stone", "Ember wick · Light", "Wood bell · Root ring",
  "data-migration-path", "Confirm beacon wick", "顺古道 · 木材", "听木铃 · 护根石圈",
  "pullSiltStone", "followOldChannel", "Lighthouse.Wick.Lit", "migrationLightPath",
  "trace-graph-title", "Trace graph", "痕迹图谱", "traceGraphPanel", "data/traceGraph/",
  "AncientTreeCard", "ancientTree.json", "Root Veins", "护根石圈",
  "LighthouseCard", "lighthouse.json", "Eastern beacon inscriptions", "东端灯塔刻痕",
]);
for (const file of [
  "traceGraph/cellar", "traceGraph/camp", "traceGraph/bank",
  "landmarks/ancientTree", "landmarks/lighthouse",
]) {
  const source = new URL("../src/frontend/src/data/" + file + ".json", import.meta.url);
  const data = JSON.parse(readFileSync(source, "utf8"));
  for (const [key, value] of Object.entries(data)) {
    if (key === "title" || typeof value?.en !== "string" || typeof value.zh !== "string") continue;
    markers.add(value.en);
    markers.add(value.zh);
  }
}

let files = 0;
const chunks = [];
for (const entry of readdirSync(dist, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || !/\.(?:html|[cm]?js|css|json|map|svg|txt|webmanifest)$/i.test(entry.name)) continue;
  const path = join(entry.parentPath, entry.name);
  const raw = readFileSync(path, "utf8");
  const decoded = raw.replace(/\\(?:u\{([\da-f]{1,6})\}|u([\da-f]{4})|x([\da-f]{2}))/gi,
    (match, point, unit, byte) => {
      const n = Number.parseInt(point ?? unit ?? byte, 16);
      return n <= 0x10ffff ? String.fromCodePoint(n) : match;
    });
  // Readers compare event kinds. Only the writer constructs this event,
  // independently of how the command ID is spelled or concatenated.
  if (/\bkind\s*:\s*["'`]present\.expand["'`]\s*,\s*capacity\b/.test(decoded))
    throw new Error("G3 expansion writer leaked into " + path);
  files++;
  if (/\.[cm]?js$/i.test(entry.name)) chunks.push(relative(dist, path).replaceAll("\\", "/"));
  for (const marker of markers) {
    if (path.includes(marker) || raw.includes(marker) || decoded.includes(marker)) {
      throw new Error("Disabled slice leaked into " + path + ": " + marker);
    }
  }
}
if (!chunks.length) throw new Error("No production JS chunks scanned");
console.log("Disabled F1/F2/F3/G3: %d markers, %d text files (%d JS), 0 hits (raw + decoded).", markers.size, files, chunks.length);
checkProductionModules(dist, chunks);

// Exercise the real staging, target, replay and cold-read paths under PROD.
execFileSync(process.execPath, ["tests/run-unit-tests.mjs", "tests/mechTransfer.test.js"], {
  cwd: new URL("../", import.meta.url),
  env: { ...process.env, NODE_ENV: "production" },
  stdio: "inherit",
});
