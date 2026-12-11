// PR bundle-size comparison (report only, never fails the build).
//   node scripts/check-bundle-diff.mjs measure <assetsDir> <out.json>
//   node scripts/check-bundle-diff.mjs compare <base.json> <head.json> <out.md>
// Sizes are gzip level 9 of every file in dist/assets, matching check-bundle-budget.
import { readFileSync, writeFileSync } from "node:fs";
import { measureBundle } from "./check-bundle-budget.mjs";

const MARKER = "<!-- emberwood-bundle-size -->";

// Hashed chunk names change every build; compare by name without the hash.
const stable = (name) => name.replace(/-[\w-]{8,}(?=\.\w+$)/, "");

function kib(bytes) {
  return (bytes / 1024).toFixed(1) + " KiB";
}

function delta(bytes) {
  if (bytes === 0) return "±0";
  const sign = bytes > 0 ? "+" : "−";
  return sign + kib(Math.abs(bytes));
}

function pct(base, head) {
  if (!base) return head ? "new" : "—";
  const value = ((head - base) / base) * 100;
  return (value > 0 ? "+" : "") + value.toFixed(2) + "%";
}

function measure(assetsDir) {
  const report = measureBundle(assetsDir);
  const files = {};
  for (const file of report.js) files[stable(file.name)] = (files[stable(file.name)] ?? 0) + file.gzipBytes;
  return { totalGzipBytes: report.totalGzipBytes, maxJsGzipBytes: report.maxJsGzipBytes, js: files };
}

function compare(base, head) {
  const rows = [
    ["Total (all assets, gzip)", base.totalGzipBytes, head.totalGzipBytes],
    ["Largest JS chunk (gzip)", base.maxJsGzipBytes, head.maxJsGzipBytes],
  ];
  const names = new Set([...Object.keys(base.js), ...Object.keys(head.js)]);
  const changed = [...names]
    .map((name) => [name, base.js[name] ?? 0, head.js[name] ?? 0])
    .filter(([, b, h]) => Math.abs(h - b) >= 256)
    .sort((a, b) => Math.abs(b[2] - b[1]) - Math.abs(a[2] - a[1]))
    .slice(0, 15);
  const table = (list) =>
    list.map(([name, b, h]) => `| ${name} | ${kib(b)} | ${kib(h)} | ${delta(h - b)} | ${pct(b, h)} |`).join("\n");
  const total = head.totalGzipBytes - base.totalGzipBytes;
  const icon = total > 10 * 1024 ? "🔺" : total < -1024 ? "🟢" : "⚪";
  return [
    MARKER,
    `## ${icon} Bundle size report`,
    "",
    "| Metric | Base | PR | Δ | Δ% |",
    "| --- | ---: | ---: | ---: | ---: |",
    table(rows),
    "",
    changed.length
      ? `<details><summary>JS chunks changed by ≥ 256 B (${changed.length})</summary>\n\n| Chunk | Base | PR | Δ | Δ% |\n| --- | ---: | ---: | ---: | ---: |\n${table(changed)}\n\n</details>`
      : "No JS chunk changed by 256 B or more.",
    "",
    "<sub>gzip -9 of `src/frontend/dist/assets`. Report only; the hard limit stays in `pnpm check:bundle`.</sub>",
  ].join("\n");
}

function main() {
  const [command, a, b, c] = process.argv.slice(2);
  if (command === "measure" && a && b) {
    writeFileSync(b, JSON.stringify(measure(a), null, 2) + "\n");
  } else if (command === "compare" && a && b && c) {
    const read = (path) => JSON.parse(readFileSync(path, "utf8"));
    writeFileSync(c, compare(read(a), read(b)) + "\n");
  } else {
    console.error("Usage: measure <assetsDir> <out.json> | compare <base.json> <head.json> <out.md>");
    process.exit(2);
  }
}

main();
