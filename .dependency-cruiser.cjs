/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-core-or-systems-to-engine",
      comment:
        "core/ and systems/ must stay independent of Phaser, React, UI components, and legacy survival/.",
      severity: "error",
      from: {
        path: "^src/frontend/src/(core|systems)/",
      },
      to: {
        path: "(^node_modules/(phaser|react|react-dom)/|^src/frontend/src/(components|survival)/)",
      },
    },
    {
      name: "no-core-or-systems-to-game",
      comment:
        "core/ and systems/ must not import game/. Tracked P1 debt: systems/survival.ts -> game/dev/devTools.ts.",
      severity: "error",
      from: {
        path: "^src/frontend/src/(core|systems)/",
        pathNot: "^src/frontend/src/systems/survival\\.ts$",
      },
      to: {
        path: "^src/frontend/src/game/",
      },
    },
    {
      name: "warn-legacy-survival-to-game",
      comment:
        "Tracked P1 debt: sever systems/survival.ts -> game/dev/devTools.ts.",
      severity: "warn",
      from: {
        path: "^src/frontend/src/systems/survival\\.ts$",
      },
      to: {
        path: "^src/frontend/src/game/",
      },
    },
    {
      name: "warn-vfx-or-entities-to-game",
      comment:
        "Tracked P1/P2 debt: vfx/ and entities/ should not depend upward on game/.",
      severity: "warn",
      from: {
        path: "^src/frontend/src/(vfx|entities)/",
      },
      to: {
        path: "^src/frontend/src/game/",
      },
    },
    {
      name: "warn-circular-runtime",
      comment:
        "Tracked P1/P2 debt: break the 17-file runtime cycle before upgrading to error.",
      severity: "warn",
      from: {
        path: "^src/frontend/src/",
      },
      to: {
        circular: true,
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
