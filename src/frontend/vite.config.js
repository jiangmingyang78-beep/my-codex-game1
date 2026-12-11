import { fileURLToPath, URL } from "url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import environment from "vite-plugin-environment";
import { phaserSource, phaserSourceBuild, productionChunks } from "./phaser-source-build.mjs";
import { statefulHmr } from "./vite-stateful-hmr.js";

const ii_url =
  process.env.DFX_NETWORK === "local"
    ? `http://uqzsh-gqaaa-aaaaq-qaada-cai.localhost:8081/authorize`
    : `https://id.ai/authorize`;

process.env.II_URL = process.env.II_URL || ii_url;

// Opt-in bundle stats: `ANALYZE=true pnpm build` writes dist/bundle-stats.json.
// The default build never loads the analyzer and its output is unchanged.
const bundleAnalyzer =
  process.env.ANALYZE === "true"
    ? [
        (await import("vite-bundle-analyzer")).analyzer({
          analyzerMode: "json",
          fileName: "bundle-stats",
        }),
      ]
    : [];

export default defineConfig({
  base: process.env.VITE_BASE_PATH || "/",
  logLevel: "error",
  define: {
    global: "globalThis",
  },
  build: {
    assetsInlineLimit: 8 * 1024,
    emptyOutDir: true,
    sourcemap: false,
    minify: true,
    rollupOptions: {
      output: {
        codeSplitting: productionChunks,
      },
      input: {
        main: fileURLToPath(new URL("./index.html", import.meta.url)),
        survival: fileURLToPath(new URL("./survival.html", import.meta.url)),
        forestEdge: fileURLToPath(new URL("./forest-edge.html", import.meta.url)),
      },
    },
  },
  optimizeDeps: {
    include: ["phaser"],
    rolldownOptions: {
      plugins: [phaserSourceBuild()],
      transform: { define: { global: "globalThis" } },
    },
  },
  server: {
    // Start transforming the lazy Adventure modules before Chromium opens them.
    warmup: process.env.E2E_TARGET === "smoke"
      ? {
          clientFiles: [
            "./src/adventureBootstrap.ts",
            "./src/game/dev/statefulHmr.ts",
            "./src/App.tsx",
            "./src/game/createGame.ts",
          ],
        }
      : undefined,
    forwardConsole: { unhandledErrors: true, logLevels: ["error"] },
    proxy: {
      "/api": {
        target: "http://127.0.0.1:4943",
        changeOrigin: true,
      },
    },
  },
  plugins: [
    statefulHmr(),
    { ...phaserSourceBuild(), apply: "build" },
    environment("all", { prefix: "CANISTER_" }),
    environment("all", { prefix: "DFX_" }),
    environment({
      II_URL: process.env.II_URL,
      II_CANISTER_ID: process.env.II_CANISTER_ID || (new URL(process.env.II_URL || "https://id.ai").hostname === "beta.id.ai" ? "fgte5-ciaaa-aaaad-aaatq-cai" : "rdmx6-jaaaa-aaaaa-aaadq-cai"),
    }),
    react(),
    ...bundleAnalyzer,
  ],
  resolve: {
    alias: [
      { find: /^phaser$/, replacement: phaserSource },
      {
        find: "declarations",
        replacement: fileURLToPath(new URL("../declarations", import.meta.url)),
      },
      {
        find: "@",
        replacement: fileURLToPath(new URL("./src", import.meta.url)),
      },
    ],
  },
});
