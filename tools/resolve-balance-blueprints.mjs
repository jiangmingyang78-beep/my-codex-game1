import { createServer } from "../src/frontend/node_modules/vite/dist/node/index.js";

export async function resolveBalanceBlueprints(root, input) {
  const server = await createServer({
    root,
    configFile: false,
    appType: "custom",
    server: { middlewareMode: true, watch: null, ws: false },
    optimizeDeps: { noDiscovery: true, include: [] },
  });

  try {
    const { prepareBlueprints } = await server.ssrLoadModule(
      "/src/frontend/src/core/schema/prepareBlueprints.ts",
    );
    return prepareBlueprints(input);
  } finally {
    await server.close();
  }
}
