import "../tools/check-constitution.mjs";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { sourceParser } from "./lib/node-bundle.mjs";
import { inspectSource } from "./lib/source-hygiene.mjs";

const MAX_LINES = 300;
const WARN_LINES = 280;
const root = fileURLToPath(new URL("../", import.meta.url));
const srcRoot = resolve(root, "src/frontend/src");
const baselinePath = resolve(root, "scripts/hygiene-baseline.json");

const args = new Set(process.argv.slice(2));
const updateBaseline = args.has("--update-baseline");
const initBaseline = args.has("--init-baseline");

const SOURCE_EXT = /\.(ts|tsx|js|jsx|mjs)$/;
const EXCLUDE_RE = /(?:^|\/)(?:data|assets)\/|\.d\.ts$|\.(?:test|spec)\./;
const ESCAPE_RE =
  /\bas\s+any\b|@ts-ignore\b|@ts-expect-error(?![ \t]*[:\-\w\s]{4,})/g;
const parse = await sourceParser();

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = resolve(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (SOURCE_EXT.test(entry.name)) out.push(full);
  }
  return out;
}

const nearLimit = [];
const currentOversized = {};
const currentDefensive = {};
const failures = [];
let scanned = 0;

for (const file of walk(srcRoot)) {
  const rel = relative(root, file).replaceAll("\\", "/");
  if (EXCLUDE_RE.test(rel)) continue;
  scanned++;
  const text = readFileSync(file, "utf8");
  const lines = text.split(/\r?\n/).length;
  if (lines > MAX_LINES) currentOversized[rel] = lines;
  else if (lines >= WARN_LINES) nearLimit.push({ rel, lines });

  const escapeHatches = (text.match(ESCAPE_RE) ?? []).length;
  const ast = inspectSource(parse(rel, text), rel);
  let emptyCatches = 0;
  for (const { rule, start, method } of ast) {
    if (rule === "empty-catch") {
      emptyCatches++;
    } else {
      const line = text.slice(0, start).split("\n").length;
      failures.push(rule + ": " + rel + ":" + line + (method ? " uses ." + method + "() in a simulation tick" : ""));
    }
  }
  if (escapeHatches > 0 || emptyCatches > 0) {
    currentDefensive[rel] = { escapeHatches, emptyCatches };
  }
}

if (nearLimit.length) {
  console.warn(
    `[check:hygiene] Warning: ${nearLimit.length} files with ${WARN_LINES}–${MAX_LINES} lines:`,
  );
  nearLimit.sort((a, b) => b.lines - a.lines || a.rel.localeCompare(b.rel));
  for (const { rel, lines } of nearLimit) console.warn(`  ${lines}  ${rel}`);
}

function fail(failures) {
  if (!failures.length) return;
  console.error("[check:hygiene] FAILED:");
  for (const issue of failures) console.error("  - " + issue);
  process.exit(1);
}

fail(failures);
if (initBaseline) {
  const payload = {
    maxLines: MAX_LINES,
    oversizedFiles: Object.fromEntries(
      Object.entries(currentOversized).sort(([a], [b]) => a.localeCompare(b)),
    ),
    defensiveHotspots: Object.fromEntries(
      Object.entries(currentDefensive).sort(([a], [b]) => a.localeCompare(b)),
    ),
  };
  writeFileSync(baselinePath, `${JSON.stringify(payload, null, 2)}\n`);
  console.log(
    `[check:hygiene] Baseline initialized: ${Object.keys(payload.oversizedFiles).length} oversized files, ${Object.keys(payload.defensiveHotspots).length} defensive hotspot files.`,
  );
  process.exit(0);
}

if (!existsSync(baselinePath)) {
  console.error(
    `[check:hygiene] Missing baseline at ${relative(root, baselinePath)}. Run with --init-baseline first.`,
  );
  process.exit(1);
}

const baseline = JSON.parse(readFileSync(baselinePath, "utf8"));

for (const [rel, lines] of Object.entries(currentOversized)) {
  const allowed = baseline.oversizedFiles?.[rel] ?? MAX_LINES;
  if (lines > allowed) {
    failures.push(
      `line-ratchet: ${rel} has ${lines} lines (limit ${allowed}, default ${MAX_LINES})`,
    );
  }
}

for (const [rel, counts] of Object.entries(currentDefensive)) {
  const allowed = baseline.defensiveHotspots?.[rel] ?? {
    escapeHatches: 0,
    emptyCatches: 0,
  };
  if (counts.escapeHatches > allowed.escapeHatches) {
    failures.push(
      `escape-hatch: ${rel} has ${counts.escapeHatches} (baseline ${allowed.escapeHatches})`,
    );
  }
  if (counts.emptyCatches > allowed.emptyCatches) {
    failures.push(
      `empty-catch: ${rel} has ${counts.emptyCatches} (baseline ${allowed.emptyCatches})`,
    );
  }
}

fail(failures);

if (updateBaseline) {
  const nextOversized = {};
  for (const [rel, prev] of Object.entries(baseline.oversizedFiles ?? {})) {
    const cur = currentOversized[rel];
    if (cur !== undefined && cur > MAX_LINES) {
      nextOversized[rel] = Math.min(cur, prev);
    }
  }
  const nextDefensive = {};
  for (const [rel, prev] of Object.entries(baseline.defensiveHotspots ?? {})) {
    const cur = currentDefensive[rel];
    if (!cur) continue;
    const escapeHatches = Math.min(cur.escapeHatches, prev.escapeHatches);
    const emptyCatches = Math.min(cur.emptyCatches, prev.emptyCatches);
    if (escapeHatches > 0 || emptyCatches > 0) {
      nextDefensive[rel] = { escapeHatches, emptyCatches };
    }
  }
  const tightened = {
    maxLines: MAX_LINES,
    oversizedFiles: Object.fromEntries(
      Object.entries(nextOversized).sort(([a], [b]) => a.localeCompare(b)),
    ),
    defensiveHotspots: Object.fromEntries(
      Object.entries(nextDefensive).sort(([a], [b]) => a.localeCompare(b)),
    ),
  };
  writeFileSync(baselinePath, `${JSON.stringify(tightened, null, 2)}\n`);
  console.log("[check:hygiene] Baseline tightened.");
}

const totalEscapes = Object.values(currentDefensive).reduce(
  (s, x) => s + x.escapeHatches,
  0,
);
const totalEmptyCatches = Object.values(currentDefensive).reduce(
  (s, x) => s + x.emptyCatches,
  0,
);
console.log(
  `[check:hygiene] OK: ${scanned} files scanned | ${Object.keys(currentOversized).length} oversized (>300L) | ${totalEscapes} escape hatches | ${totalEmptyCatches} empty catches (within ratchet)`,
);
