import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "../src/frontend/node_modules/vite/dist/node/index.js";

const root = fileURLToPath(new URL("../", import.meta.url));
const dataDir = resolve(root, "src/frontend/src/data");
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
  const [{ dataFiles }, { validateGameData }, { resolveSurvivalTuning }] =
    await Promise.all([
      server.ssrLoadModule("/src/frontend/src/core/gameData.ts"),
      server.ssrLoadModule("/src/frontend/src/core/dataValidator.ts"),
      server.ssrLoadModule("/src/frontend/src/systems/survivalOverrides.js"),
    ]);

  const data = validateGameData(dataFiles);

  const overrideRaw = JSON.parse(readFileSync(survivalBalancePath, "utf8"));
  resolveSurvivalTuning(data.balance.survival, overrideRaw);

  const coreKeys = new Set(Object.keys(dataFiles).map((k) => `${k}.json`));
  const auxFiles = readdirSync(dataDir)
    .filter((name) => name.endsWith(".json") && !coreKeys.has(name))
    .sort();
  for (const name of auxFiles) {
    JSON.parse(readFileSync(resolve(dataDir, name), "utf8"));
  }

  const ms = Math.round(performance.now() - t0);
  console.log(
    `[validate:data] OK (${ms}ms): ${coreKeys.size} validated game tables + survival-balance.json + ${auxFiles.length} auxiliary JSONs` +
      ` (items=${data.items.size}, recipes=${data.recipes.size}, enemies=${data.enemies.size}, regions=${data.regions.size}, heroes=${data.heroes.size})`,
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
