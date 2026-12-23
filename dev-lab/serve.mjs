import { meadowArt } from "./meadow-art.mjs";
import { createServer } from "../src/frontend/node_modules/vite/dist/node/index.js";
import { fileURLToPath, pathToFileURL } from "node:url";

export async function startLab(port = 5193) {
  if (process.env.NODE_ENV === "production") throw Error("Development only");
  const root = fileURLToPath(new URL(".", import.meta.url));
  const server = await createServer({
    root,
    configFile: false,
    plugins: [meadowArt()],
    envDir: false,
    publicDir: false,
    cacheDir: "../.cache/vite-lighting",
    server: { host: "127.0.0.1", port, strictPort: true, fs: { strict: true, allow: [root] } },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  await server.listen();
  return { server, url: `${server.resolvedUrls.local[0]}pixel-lighting.html` };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { url } = await startLab();
  console.log(url);
}
