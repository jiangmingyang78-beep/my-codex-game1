import { previousContent } from "./lib/previous-content.mjs";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PNG } from "pngjs";
import sharp from "sharp";
import { heroSheetDimensions, isHeroSheetFile } from "../src/frontend/hero-sheet-header.mjs";
import { createServer } from "../src/frontend/node_modules/vite/dist/node/index.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const dataDir = resolve(root, "src/frontend/src/data");
const heroSheetDir = resolve(root, "src/frontend/public/assets/sprites/heroes");
const survivalBalancePath = resolve(
  root,
  "src/frontend/public/survival-balance.json",
);

const t0 = performance.now();

const server = await createServer({
  configFile: false,
  root,
  appType: "custom",
  resolve: { alias: { "@": resolve(root, "src/frontend/src") } },
  server: { middlewareMode: true, watch: null, ws: false },
  optimizeDeps: { noDiscovery: true, include: [] },
});

try {
  const [
    { checkedTables },
    { schemas },
    { validateDataSnapshot },
    { resolveSurvivalTuning },
  ] = await Promise.all([
    server.ssrLoadModule("/scripts/lib/nested-content.mjs"),
    server.ssrLoadModule("/src/frontend/src/core/dataSchemas.ts"),
    server.ssrLoadModule("/src/frontend/src/core/schema/dataSnapshot.ts"),
    server.ssrLoadModule("/src/frontend/src/systems/survivalOverrides.js"),
  ]);

  const coreKeys = new Set(Object.keys(schemas).map((k) => `${k}.json`));
  const tables = checkedTables(dataDir, previousContent(root), { requireMechWeapons: true, requireTraceGraph: true, requireAncientTree: true, requireLighthouse: true, requireWolf: true, requireBird: true });
  const authored = Object.fromEntries([...coreKeys].map((name) => [name.slice(0, -5), tables.get(name)]));
  const heroSheets = new Set(readdirSync(heroSheetDir));
  const webp = new Map(await Promise.all([...heroSheets].filter(
    (file) => isHeroSheetFile(file) && file.endsWith(".webp"),
  ).map(async (file) => {
    const bytes = readFileSync(resolve(heroSheetDir, file));
    const dimensions = heroSheetDimensions(bytes, file);
    const { info } = await sharp(bytes).raw().toBuffer({ resolveWithObject: true });
    if (info.width !== dimensions.width || info.height !== dimensions.height)
      throw new Error('Hero WebP dimensions do not match its header: ' + file);
    return [file, dimensions];
  })));
  const { data, graph, checked } = validateDataSnapshot(
    authored,
    tables,
    (file, path) => {
      if (!isHeroSheetFile(file) || !heroSheets.has(file))
        throw new Error(`${path}: missing hero sheet ${JSON.stringify(file)}`);
      if (webp.has(file)) return webp.get(file);
      try {
        const { width, height } = PNG.sync.read(
          readFileSync(resolve(heroSheetDir, file)),
        );
        return { width, height };
      } catch (error) {
        throw new Error(`${path}: invalid hero PNG ${JSON.stringify(file)}`, {
          cause: error,
        });
      }
    },
  );
  const overrideRaw = JSON.parse(readFileSync(survivalBalancePath, "utf8"));
  resolveSurvivalTuning(data.balance.survival, overrideRaw);
  const otherAuxiliary = tables.size - coreKeys.size - checked;
  console.log(`[validate:data] graph: ${graph.tables.length} tables, ${graph.edges.length} references, ${graph.orphans.length} unreferenced keys`);
  console.log(`[validate:data] graph tables: ${graph.tables.join(", ")}`);
  const extra = otherAuxiliary
    ? ` + ${otherAuxiliary} other auxiliary JSONs`
    : "";

  const ms = Math.round(performance.now() - t0);
  console.log(
    `[validate:data] OK (${ms}ms): ${coreKeys.size} validated game tables + survival-balance.json + ${checked} semantically checked auxiliary JSONs${extra} (items=${data.items.size}, recipes=${data.recipes.size}, tiles=${data.tiles.size}, lootTables=${data.lootTables.size}, events=${data.events.size})`,
  );
} catch (error) {
  console.error(
    "[validate:data] FAILED:",
    error instanceof Error ? error.message : String(error),
  );
  process.exitCode = 1;
} finally {
  await server.close();
}
