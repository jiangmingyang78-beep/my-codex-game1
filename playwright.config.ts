import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";

const snowNight = process.env.E2E_TARGET === "snow-night";
const ink = process.env.E2E_TARGET === "ink";
const hmr = process.env.E2E_TARGET === "hmr";
const development = hmr || ink || snowNight || process.env.E2E_TARGET === "development";
const smoke = process.env.E2E_TARGET === "smoke";
const mobile = process.env.E2E_TARGET === "mobile";
const visualSnapshots = process.env.E2E_TARGET === "visual-snapshots";
const stability = process.env.E2E_TARGET === "stability";
const port = development || smoke ? 4179 : 4180;
const externalURL = process.env.E2E_BASE_URL;
const baseURL = externalURL ?? ("http://127.0.0.1:" + port);
const vite = "node node_modules/vite/bin/vite.js";
const serve = vite + (development ? "" : " preview") + " --host 127.0.0.1 --port " + port + " --strictPort";
const smokeBuild = " --config vite.smoke.config.js --mode smoke --outDir ../../.cache/smoke-app";
const requestedBrowser = process.env.E2E_BROWSER;
const browserName =
  requestedBrowser === "firefox" || requestedBrowser === "webkit"
    ? requestedBrowser
    : "chromium";
const indexedDBMode = process.env.E2E_INDEXEDDB ?? "";
const storageSuffix = ["normal", "missing", "blocked"].includes(indexedDBMode)
  ? "-" + indexedDBMode
  : "";
const withoutCache = process.env.E2E_CACHE_STORAGE === "missing";
const target = hmr ? "hmr" : ink ? "ink" : snowNight ? "snow-night" : stability ? "stability" : mobile ? "mobile" : visualSnapshots ? "visual-snapshots" : smoke ? "smoke" : development ? "development" : "production";
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: visualSnapshots ? "opt-stack-snapshots.spec.ts" : hmr ? ["stateful-hmr.dev.spec.ts", "blueprint-hmr.dev.spec.ts", "trait-ui-and-ai.dev.spec.ts"] : ink ? ["ink-render.visual.spec.ts", "ink-miracles.visual.spec.ts", "ink-finale.visual.spec.ts", "ink-timing.spec.ts", "ink-feature-input.spec.ts", "phase3-batching.visual.spec.ts"] : snowNight
    ? [
        "snow-night.visual.spec.ts",
        "winter-feedback.visual.spec.ts",
        "survival-feedback.visual.spec.ts",
        "snow-studies.visual.spec.ts",
        "blizzard-fog.visual.spec.ts",
        "snow-trails-lamp.visual.spec.ts",
        "survival-winter-details.visual.spec.ts",
        "survival-materials.visual.spec.ts",
        "short-slash.visual.spec.ts",
        "navigation-feedback.visual.spec.ts",
        "mine-route.visual.spec.ts",
        "mining-haptics.visual.spec.ts",
        "snow-bow.visual.spec.ts",
      ]
    : stability
    ? "runtime-recovery.smoke.spec.ts"
    : mobile
    ? "mobile-runtime.smoke.spec.ts"
    : smoke
    ? ["headless-hook.smoke.spec.ts", "ink-hotkeys.smoke.spec.ts", "game-bridge.lifecycle.spec.ts", "forest-edge.smoke.spec.ts", "tape-replay.dev.spec.ts"]
    : development
      ? ["adventure-regression.spec.ts", "tape-replay.dev.spec.ts", "timeline-storage.dev.spec.ts", "world-v6.dev.spec.ts", "mechanisms.dev.spec.ts"]
      : "*.smoke.spec.ts",
  outputDir: ".cache/ci-playwright/" + target +
    (browserName === "chromium" ? "" : "-" + browserName) +
    storageSuffix + (withoutCache ? "-no-cache" : ""),
  workers: 1,
  timeout: development ? 120_000 : 30_000,
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never", outputFolder: ".cache/playwright-report/" + target }]]
    : "list",
  use: {
    browserName,
    baseURL,
    viewport: { width: 1024, height: 640 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: browserName === "chromium" ? {
      ...(executablePath ? { executablePath } : {}),
      args: [
        "--use-gl=angle",
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
        "--enable-webgl",
        // Chromium's Local Network Access checks block the Vite HMR
        // WebSocket reconnect after reload in dev specs (same-origin
        // 127.0.0.1), surfacing as a console error. Test browser only.
        "--disable-features=LocalNetworkAccessChecks",
      ],
    } : browserName === "firefox" ? {
      // Headless Firefox on Windows can stall in software WebGL.
      firefoxUserPrefs: { "webgl.disabled": true },
    } : undefined,
  },
  webServer: externalURL ? undefined : {
    cwd: resolve("src/frontend"),
    command: smoke ? vite + " build" + smokeBuild + " && " + serve + smokeBuild : serve,
    // Include DEV hooks and the command tape in the isolated smoke bundle.
    env: smoke ? { NODE_ENV: "development" } : undefined,
    timeout: smoke ? 120_000 : undefined,
    url: baseURL,
    reuseExistingServer: false,
  },
});
