// Fail closed: without SWC, the fallback parser misclassifies TypeScript edges.
require("./scripts/check-swc.cjs")();
require("./scripts/check-timeline-boundaries.cjs").checkBoundaries(__dirname);

// The SWC dependency extractor skips standalone aliases such as
// type T = import("@/features/example").T. Check those AST nodes directly.
const { readdirSync, readFileSync } = require("node:fs");
const { dirname, join, relative, resolve, sep } = require("node:path");
const { parseSync } = require("@swc/core");
const sourceRoot = join(__dirname, "src/frontend/src");
const featureRoot = join(sourceRoot, "features");
const compositionRoot = join(sourceRoot, "core/features/defaultFeatures.ts");

function checkImportTypes(node, file) {
  if (!node || typeof node !== "object") return;
  if (node.type === "TsImportType") {
    const specifier = node.argument.value;
    const target = specifier.startsWith("@/")
      ? resolve(sourceRoot, specifier.slice(2))
      : resolve(dirname(file), specifier);
    if (target === featureRoot || target.startsWith(featureRoot + sep))
      throw new Error(
        `no-core-or-systems-to-features: ${relative(sourceRoot, file)} → ${specifier}`,
      );
  }
  for (const child of Object.values(node)) checkImportTypes(child, file);
}

for (const layer of ["core", "systems"]) {
  const dir = join(sourceRoot, layer);
  for (const name of readdirSync(dir, { recursive: true })) {
    if (!/\.[cm]?tsx?$/.test(name)) continue;
    const file = join(dir, name);
    if (file === compositionRoot) continue;
    const text = readFileSync(file, "utf8");
    if (!text.includes("features") || !text.includes("import")) continue;
    const ast = parseSync(text, { syntax: "typescript", tsx: name.endsWith(".tsx") });
    checkImportTypes(ast, file);
  }
}

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-survival-to-game",
      severity: "error",
      from: { path: "^src/frontend/src/survival/" },
      to: { path: "^src/frontend/src/game/", dynamic: false },
    },
    {
      name: "no-timeline-to-platform",
      severity: "error",
      from: { path: "^src/frontend/src/timeline/" },
      to: { path: "(^src/frontend/src/(game|render|survival|components|vfx)/|(^|/)(phaser|react|react-dom|canvas|jsdom|@napi-rs/canvas)(/|$))" },
    },
    {
      name: "no-core-or-systems-to-features",
      comment: "Only the default feature composition root may import features, including types.",
      severity: "error",
      from: {
        path: "^src/frontend/src/(core|systems)/",
        pathNot: "^src/frontend/src/core/features/defaultFeatures\\.ts$",
      },
      to: { path: "^src/frontend/src/features/" },
    },
    {
      name: "no-core-or-systems-to-engine",
      comment:
        "core/, state/ and systems/ must stay independent of Phaser, React, UI components, and legacy survival/.",
      severity: "error",
      from: {
        path: "^src/frontend/src/((core|state|systems)/|features/[^/]+/sim/|features/[^/]+/manifest\\.ts$)",
      },
      to: {
        path: "((^|/)node_modules/(phaser|react|react-dom)/|^src/frontend/src/(components|survival)/)",
      },
    },
    {
      name: "no-core-or-systems-to-game",
      comment: "core/, state/ and systems/ must not import game/ or render/.",
      severity: "error",
      from: {
        path: "^src/frontend/src/((core|state|systems)/|features/[^/]+/sim/|features/[^/]+/manifest\\.ts$)",
      },
      to: { path: "^src/frontend/src/((game|render)/|features/[^/]+/view/)" },
    },
    {
      name: "no-systems-to-core-barrel-or-commands",
      comment:
        "systems/ must import core/ submodules directly instead of core/index.ts or core/commands.ts.",
      severity: "error",
      from: {
        path: "^src/frontend/src/systems/",
      },
      to: {
        path: "^src/frontend/src/core/(index\\.ts|commands\\.ts)$",
      },
    },
    {
      name: "no-vfx-or-entities-to-game",
      comment:
        "vfx/ and entities/ must not depend upward on game/.",
      severity: "error",
      from: {
        path: "^src/frontend/src/(vfx|entities)/",
      },
      to: {
        path: "^src/frontend/src/game/",
      },
    },
    {
      name: "no-circular-runtime",
      comment:
        "Runtime imports must be acyclic; erased TypeScript references remain available to boundary rules.",
      severity: "error",
      from: {
        path: "^src/frontend/src/",
      },
      to: {
        circular: true,
        dependencyTypesNot: ["type-only", "type-import"],
        viaOnly: {
          dependencyTypesNot: ["type-only", "type-import"],
        },
      },
    },
  ],
  options: {
    knownViolations: require("./scripts/survival-known-violations.json"),
    baseline: { staleEntriesSeverity: "error" },
    parser: "swc",
    doNotFollow: {
      path: "node_modules",
    },
    tsPreCompilationDeps: false,
    tsConfig: {
      fileName: "src/frontend/tsconfig.json",
    },
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default"],
      mainFields: ["module", "main", "types", "typings"],
    },
  },
};
