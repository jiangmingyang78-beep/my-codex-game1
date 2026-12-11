import { fileURLToPath } from "node:url";
import { defineConfig, mergeConfig } from "vite";
import viteConfig from "./vite.config.js";

export default defineConfig(mergeConfig(viteConfig, {
  build: {
    manifest: "smoke-manifest.json",
    rollupOptions: {
      input: {
        smokeBridge: fileURLToPath(new URL("./tests/smokeBridge.ts", import.meta.url)),
      },
      preserveEntrySignatures: "allow-extension",
    },
  },
}));
