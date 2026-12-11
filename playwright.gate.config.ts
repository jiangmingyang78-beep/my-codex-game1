import { defineConfig, devices } from "@playwright/test";

// Quality-gate smoke: 3 entries x (desktop + mobile landscape touch) on a
// production preview. Kept separate from playwright.config.ts, which drives
// the existing E2E_TARGET suites.
const port = 4173;
const baseURL = `http://127.0.0.1:${port}`;
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;

export default defineConfig({
  testDir: "./tests/e2e",
  testMatch: "quality-gate.spec.ts",
  outputDir: ".cache/ci-playwright/quality-gate",
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never", outputFolder: ".cache/playwright-report/quality-gate" }]]
    : "list",
  use: {
    baseURL,
    browserName: "chromium",
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    launchOptions: {
      ...(executablePath ? { executablePath } : {}),
      args: [
        "--use-gl=angle",
        "--use-angle=swiftshader",
        "--enable-unsafe-swiftshader",
        "--enable-webgl",
      ],
    },
  },
  projects: [
    {
      name: "desktop",
      use: { viewport: { width: 1280, height: 720 } },
    },
    {
      name: "mobile-landscape-touch",
      use: {
        ...devices["Pixel 7 landscape"],
        browserName: "chromium",
      },
    },
  ],
  webServer: {
    command: `pnpm preview --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
