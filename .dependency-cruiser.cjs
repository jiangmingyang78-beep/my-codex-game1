// Fail closed: without SWC, the fallback parser misclassifies TypeScript edges.
require("./scripts/check-swc.cjs")();

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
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
