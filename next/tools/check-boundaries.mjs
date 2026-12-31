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
// Comments and string/template/regex literal contents are masked before
// scanning, so mentioning a banned name in prose is not a violation;
// import specifiers are read back from the original text at the position
// the masked scan found. A dynamic import() whose specifier is not a
// plain string literal cannot be checked, so in sim/shared code it is a
// violation by itself.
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
 * Blank out comments and string/template/regex literal contents, keeping
 * delimiters, code inside template ${...} expressions, length and
 * newlines, so positions and line numbers still match the original.
 * @param {string} source
 * @returns {string}
 */
function maskSource(source) {
  const out = source.split("");
  const blank = (index) => {
    if (out[index] !== "\n") out[index] = " ";
  };
  // Stack entries: { kind: "template" } or { kind: "expr", depth: number }
  // for a ${...} inside a template literal.
  const stack = [];
  let prevSignificant = "";
  let i = 0;
  while (i < source.length) {
    const char = source[i];
    const next = source[i + 1] ?? "";
    const top = stack[stack.length - 1];

    if (top?.kind === "template") {
      if (char === "\\") {
        blank(i);
        blank(i + 1);
        i += 2;
      } else if (char === "`") {
        stack.pop();
        prevSignificant = "`";
        i += 1;
      } else if (char === "$" && next === "{") {
        stack.push({ kind: "expr", depth: 1 });
        i += 2;
      } else {
        blank(i);
        i += 1;
      }
      continue;
    }

    if (char === "/" && next === "/") {
      while (i < source.length && source[i] !== "\n") blank(i++);
      continue;
    }
    if (char === "/" && next === "*") {
      blank(i);
      blank(i + 1);
      i += 2;
      while (i < source.length && !(source[i] === "*" && source[i + 1] === "/")) blank(i++);
      blank(i);
      blank(i + 1);
      i += 2;
      continue;
    }
    if (char === '"' || char === "'") {
      i += 1;
      while (i < source.length && source[i] !== char && source[i] !== "\n") {
        if (source[i] === "\\") blank(i++);
        blank(i++);
      }
      i += 1; // closing quote (or newline/EOF)
      prevSignificant = char;
      continue;
    }
    if (char === "`") {
      stack.push({ kind: "template" });
      i += 1;
      continue;
    }
    if (
      char === "/" &&
      (prevSignificant === "" || "(,=:[!&|?{};+-*%<>^~".includes(prevSignificant))
    ) {
      // Regex literal: mask its contents like a string.
      i += 1;
      let inClass = false;
      while (i < source.length && source[i] !== "\n") {
        if (source[i] === "\\") {
          blank(i);
          blank(i + 1);
          i += 2;
          continue;
        }
        if (source[i] === "[") inClass = true;
        if (source[i] === "]") inClass = false;
        if (source[i] === "/" && !inClass) break;
        blank(i++);
      }
      i += 1; // closing slash
      while (/[a-z]/i.test(source[i] ?? "")) i += 1; // flags
      prevSignificant = "/";
      continue;
    }
    if (top?.kind === "expr") {
      if (char === "{") top.depth += 1;
      if (char === "}") {
        top.depth -= 1;
        if (top.depth === 0) stack.pop();
      }
    }
    if (!/\s/.test(char)) prevSignificant = char;
    i += 1;
  }
  return out.join("");
}

/** Read the string literal starting at `index` in the original source. */
function readLiteral(source, index) {
  const quote = source[index];
  let value = "";
  for (let i = index + 1; i < source.length; i += 1) {
    if (source[i] === "\\") {
      value += source[i + 1] ?? "";
      i += 1;
    } else if (source[i] === quote) {
      return value;
    } else {
      value += source[i];
    }
  }
  return value;
}

/**
 * Find every import specifier: static imports (including side-effect
 * imports), export ... from, and dynamic import() with a literal
 * specifier. Also returns dynamic import() calls whose specifier is not
 * a plain literal.
 * @param {string} masked
 * @param {string} source
 * @returns {{ imports: { specifier: string, line: number }[],
 *             dynamicNonLiteral: { line: number }[] }}
 */
function findImports(masked, source) {
  const imports = [];
  const patterns = [
    /\bimport\s+(?:[^'";]*?\sfrom\s*)?(["']) *\1/g,
    /\bexport\s+[^'";]*?\sfrom\s*(["']) *\1/g,
    /\bimport\s*\(\s*(["'`])/g,
  ];
  for (const pattern of patterns) {
    for (const match of masked.matchAll(pattern)) {
      const quoteIndex = match.index + match[0].search(/["'`]/);
      if (match[1] === "`" && source.slice(quoteIndex).startsWith("`${")) continue;
      const specifier = readLiteral(source, quoteIndex);
      if (specifier.includes("${")) continue;
      const line = masked.slice(0, match.index).split("\n").length;
      imports.push({ specifier, line });
    }
  }
  const dynamicNonLiteral = [];
  for (const match of masked.matchAll(/\bimport\s*\(/g)) {
    const rest = masked.slice(match.index + match[0].length);
    const first = rest.match(/^\s*(\S)/)?.[1] ?? "";
    const quoteIndex = match.index + match[0].length + rest.indexOf(first);
    const isLiteral =
      (first === '"' || first === "'") ||
      (first === "`" && !readLiteral(source, quoteIndex).includes("${"));
    if (!isLiteral) {
      dynamicNonLiteral.push({ line: masked.slice(0, match.index).split("\n").length });
    }
  }
  return { imports, dynamicNonLiteral };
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
  const masked = maskSource(source);
  const { imports, dynamicNonLiteral } = findImports(masked, source);

  for (const { specifier, line } of imports) {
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

  if (simOrShared) {
    for (const { line } of dynamicNonLiteral) {
      violations.push({
        file: normalized,
        line,
        message: "sim/shared code must not use dynamic import() with a non-literal specifier",
      });
    }
  }

  const isTest = normalized.endsWith(".test.ts") || normalized.endsWith(".spec.ts");
  if (simOrShared && !isTest) {
    masked.split("\n").forEach((text, index) => {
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
export function collectFiles(root, dir = root) {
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

/** Check every .ts file in the tree rooted at `root`. */
export function checkTree(root) {
  const violations = [];
  for (const file of collectFiles(root)) {
    violations.push(...checkSource(file, readFileSync(join(root, file), "utf8")));
  }
  return violations;
}

function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const violations = checkTree(root);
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
