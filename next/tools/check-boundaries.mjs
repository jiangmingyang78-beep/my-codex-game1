// Boundary rules from next/AGENTS.md, checked over every .ts file under
// next/ outside vendor/, node_modules/ and dist/.
//
// 1. A sim/ or shared/ file (other than shared/platform/) must not import
//    phaser, three, react or a path containing vendor/hex-world.
// 2. A file in one era must not import from another era.
// 3. A non-test sim/ or shared/ file (other than shared/platform/) must not
//    use Math.random, Date.now, new Date or performance.
//
// Static imports, export ... from and dynamic import() are all checked.
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ERAS = ["past", "present", "future"];
const BANNED_PACKAGES = ["phaser", "three", "react"];
const BANNED_USAGE = [
  { pattern: /\bMath\.random\b/, label: "Math.random" },
  { pattern: /\bDate\.now\b/, label: "Date.now" },
  { pattern: /\bnew\s+Date\b/, label: "new Date" },
  { pattern: /\bperformance\./, label: "performance." },
];

/**
 * @typedef {{ file: string, line: number, message: string }} Violation
 */

/** Normalize a path to forward slashes, relative to next/. */
function normalize(path) {
  return path.split(sep).join("/").replace(/^\.\//, "");
}

function isPlatform(file) {
  return file.startsWith("shared/platform/");
}

function isSimOrShared(file) {
  const segments = file.split("/");
  return segments.includes("sim") || segments[0] === "shared";
}

function eraOf(file) {
  const first = file.split("/")[0];
  return ERAS.includes(first) ? first : null;
}

/** Resolve a relative import specifier against the importing file. */
function resolveSpecifier(file, specifier) {
  if (!specifier.startsWith(".")) return normalize(specifier);
  const parts = dirname(file).split("/").filter((part) => part !== ".");
  for (const part of specifier.split("/")) {
    if (part === "." || part === "") continue;
    if (part === "..") parts.pop();
    else parts.push(part);
  }
  return parts.join("/");
}

/**
 * Find every import specifier in source text: static imports (including
 * side-effect imports), export ... from, and dynamic import().
 * @param {string} source
 * @returns {{ specifier: string, line: number }[]}
 */
function findImports(source) {
  const found = [];
  const patterns = [
    /\bimport\s+(?:[^'";]*?\sfrom\s*)?["']([^"']+)["']/g,
    /\bexport\s+[^'";]*?\sfrom\s*["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const pattern of patterns) {
    for (const match of source.matchAll(pattern)) {
      const line = source.slice(0, match.index).split("\n").length;
      found.push({ specifier: match[1], line });
    }
  }
  return found;
}

/**
 * Check one file's source text against the boundary rules.
 * @param {string} file path relative to next/, forward slashes
 * @param {string} source
 * @returns {Violation[]}
 */
export function checkSource(file, source) {
  const normalized = normalize(file);
  /** @type {Violation[]} */
  const violations = [];
  const simOrShared = isSimOrShared(normalized) && !isPlatform(normalized);
  const era = eraOf(normalized);

  for (const { specifier, line } of findImports(source)) {
    if (simOrShared) {
      const bannedPackage = BANNED_PACKAGES.some(
        (name) => specifier === name || specifier.startsWith(`${name}/`),
      );
      if (bannedPackage || specifier.includes("vendor/hex-world")) {
        violations.push({
          file: normalized,
          line,
          message: `sim/shared code must not import "${specifier}"`,
        });
      }
    }
    if (era) {
      const targetEra = eraOf(resolveSpecifier(normalized, specifier));
      if (targetEra && targetEra !== era) {
        violations.push({
          file: normalized,
          line,
          message: `era "${era}" must not import from era "${targetEra}" ("${specifier}")`,
        });
      }
    }
  }

  const isTest = normalized.endsWith(".test.ts");
  if (simOrShared && !isTest) {
    const lines = source.split("\n");
    lines.forEach((text, index) => {
      for (const { pattern, label } of BANNED_USAGE) {
        if (pattern.test(text)) {
          violations.push({
            file: normalized,
            line: index + 1,
            message: `sim/shared code must not use ${label}; use shared/rng.ts and caller-supplied time`,
          });
        }
      }
    });
  }

  return violations;
}

/** Collect every .ts file under root outside vendor/, node_modules/, dist/. */
function collectFiles(root, dir = root) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (["vendor", "node_modules", "dist"].includes(entry.name)) continue;
      files.push(...collectFiles(root, join(dir, entry.name)));
    } else if (entry.name.endsWith(".ts")) {
      files.push(relative(root, join(dir, entry.name)));
    }
  }
  return files;
}

function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const violations = [];
  for (const file of collectFiles(root)) {
    violations.push(...checkSource(file, readFileSync(join(root, file), "utf8")));
  }
  for (const violation of violations) {
    console.error(`${violation.file}:${violation.line}: ${violation.message}`);
  }
  if (violations.length > 0) {
    console.error(`check-boundaries: ${violations.length} violation(s)`);
    process.exit(1);
  }
  console.log("check-boundaries: no violations");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
