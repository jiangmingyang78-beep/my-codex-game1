import path from "node:path";
import { fileURLToPath } from "node:url";

const toolDir = path.dirname(fileURLToPath(import.meta.url));

export default {
  root: toolDir,
  base: "./",
  publicDir: false,
  // knowledge.json (all docs) is bundled on purpose so dist/ works offline.
  build: { outDir: path.join(toolDir, "dist"), emptyOutDir: true, chunkSizeWarningLimit: 1200 },
  server: { host: "127.0.0.1", port: 4190, strictPort: false, open: !process.env.KB_NO_OPEN },
};
