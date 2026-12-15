import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { heroSheetDimensions, isHeroSheetFile } from "./hero-sheet-header.mjs";

const simulation = "/src/core/simulation.ts";
const shader = "/src/features/ink/view/lighting/InkWorldPostFX.ts";

export function statefulHmr() {
  let heroSheets;
  return {
    name: "emberwood-stateful-hmr",
    apply: "serve",
    hotUpdate: {
      order: "post",
      async handler({ file, read, server, modules, timestamp, type }) {
        if (this.environment.name !== "client") return;
        const path = file.slice(server.config.root.length);
        if (/^\/src\/data\/[^/]+\.json$/.test(path)) {
          const event = { path, timestamp };
          try {
            event.raw = type === "delete" ? null : await read();
            heroSheets ??= readHeroSheets(server.config.publicDir);
            event.heroSheets = heroSheets;
          } catch (error) {
            event.error = String(error);
          }
          this.environment.hot.send("emberwood:data", event);
          return [];
        }

        const root = /^\/src\/core\/(run|simulation)\.ts$/.test(path)
          ? simulation
          : /^\/src\/features\/ink\/view\/lighting\/(InkWorldPostFX|ink(ImpactStage|PaperLut|PaperStage|GodRaysStage|MineralStage|ShaderCommon|ShatterStage|BacklashShaders|FluidShaders|RadianceShaders))\.ts$/.test(path)
            ? shader
            : null;
        if (!root || !modules.length) return;
        const graph = this.environment.moduleGraph;
        const seen = new Set();
        for (const mod of modules) graph.invalidateModule(mod, seen, timestamp, true);
        const base = server.config.base;
        this.environment.hot.send("emberwood:code", {
          path,
          url: `${base}${root.slice(1)}?t=${timestamp}`,
          target: root === simulation ? "simulation" : "shader",
          timestamp,
        });
        return [];
      },
    },
  };
}

function readHeroSheets(publicDir) {
  const dir = join(publicDir, "assets/sprites/heroes");
  return Object.fromEntries(readdirSync(dir)
    .filter(isHeroSheetFile)
    .map((name) => {
      return [name, heroSheetDimensions(readFileSync(join(dir, name)), name)];
    }));
}
