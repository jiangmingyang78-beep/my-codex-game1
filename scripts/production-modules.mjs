import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const frontend = fileURLToPath(new URL("../src/frontend/", import.meta.url));
const cache = new URL("../.cache/", import.meta.url);
const report = new URL("production-modules.json", cache);
const digest = bytes => createHash("sha256").update(bytes).digest("hex");

function sourcePath(id) {
  return relative(frontend, id.split("?")[0]).replaceAll("\\", "/");
}

// Keep build metadata outside dist. Smoke builds have a separate outDir.
const workers = new Map();
const sources = ids => [...ids].map(sourcePath).filter(id => /^(src|tidal)\//.test(id));

// Vite emits worker chunks as assets in the parent bundle. Record their
// module graph in the worker build, when the chunk metadata is available.
export function workerModules() {
  return {
    name: "emberwood-worker-modules",
    generateBundle(_, bundle) {
      const graph = sources(this.getModuleIds());
      for (const file of Object.values(bundle)) {
        if (file.type !== "chunk") continue;
        workers.set(file.fileName, {
          name: file.fileName, digest: digest(file.code), graph, modules: sources(file.moduleIds),
        });
      }
    },
  };
}

export function productionModules() {
  return {
    name: "emberwood-production-modules",
    apply: "build",
    buildStart() { workers.clear(); },
    writeBundle(options, bundle) {
      if (!options.dir || resolve(options.dir) !== resolve(frontend, "dist")) return;
      const chunks = Object.values(bundle).filter(file => file.type === "chunk").map(file => ({
        name: file.fileName,
        digest: digest(file.code),
        modules: sources(file.moduleIds),
      }));
      const graph = sources(this.getModuleIds());
      for (const { graph: dependencies, ...chunk } of workers.values()) {
        chunks.push(chunk);
        graph.push(...dependencies);
      }
      mkdirSync(cache, { recursive: true });
      writeFileSync(report, JSON.stringify({ graph, chunks }));
    },
  };
}

const optional = new Set([
  "src/adapters/mechanisms.ts",
  "src/adapters/mechanismButtons.ts",
  "src/adapters/woodBell.ts",
  "src/adapters/campMechanisms.ts",
  "src/game/world/MechanismView.ts",
  "src/systems/combat/weaponActions.ts",
  "src/systems/combat/mechWeapons.ts",
  "src/core/schema/mechWeapons.ts",
  "src/data/abilities/mechWeapons.json",
]);

export function checkModuleOwners({ graph, chunks }, names, read) {
  const remaining = new Set(names);
  const owners = new Set();
  for (const chunk of chunks) {
    if (!remaining.delete(chunk.name) || digest(read(chunk.name)) !== chunk.digest)
      throw new Error("Unmatched production chunk: " + chunk.name);
    for (const id of chunk.modules) {
      if (optional.has(id)) throw new Error("Optional G3 module in " + chunk.name + ": " + id);
      owners.add(id);
    }
  }
  if (remaining.size) throw new Error("Missing chunk ownership: " + [...remaining].join(", "));
  for (const id of graph)
    if (optional.has(id)) throw new Error("Optional G3 module in production graph: " + id);
  for (const required of ["src/adapters/campPanel.ts", "src/timeline/anchorHistory.ts",
    "src/adapters/storage/publication.ts"]) {
    if (!owners.has(required) || !graph.includes(required))
      throw new Error("Missing production module evidence: " + required);
  }
  return owners.size;
}

export function checkProductionModules(dist, names) {
  const modules = checkModuleOwners(JSON.parse(readFileSync(report, "utf8")), names,
    name => readFileSync(resolve(dist, name)));
  console.log("Production module ownership: %d sources, %d chunks, 0 optional G3 modules.", modules, names.length);
}
