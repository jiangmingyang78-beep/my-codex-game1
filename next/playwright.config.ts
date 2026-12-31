import { defineConfig, devices } from "@playwright/test";

// Two static projects: built (production build) and dev (dev server,
// e2e/*.dev.spec.ts, first added by card 0.3). Declaring both
// unconditionally means dev specs in subdirectories are picked up, not
// silently skipped; a project matching zero tests does not fail the run
// (only a run selecting zero tests overall errors).
const builtPort = 4173;
const devPort = 5173;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? "github" : "list",
  outputDir: "test-results",
  projects: [
    {
      name: "built",
      testMatch: /.*\.spec\.ts/,
      testIgnore: /.*\.dev\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], baseURL: `http://127.0.0.1:${builtPort}` },
    },
    {
      name: "dev",
      testMatch: /.*\.dev\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], baseURL: `http://127.0.0.1:${devPort}` },
    },
  ],
  webServer: [
    {
      // --host pins the test server to IPv4 loopback; Vite's default
      // localhost binding can be IPv6-only, which the readiness URL and
      // baseURL below would never reach. This is test config only, not
      // server.host/preview.host in vite.config.ts.
      command: `pnpm build && pnpm preview --host 127.0.0.1 --port ${builtPort} --strictPort`,
      url: `http://127.0.0.1:${builtPort}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
    {
      command: `pnpm dev --host 127.0.0.1 --port ${devPort} --strictPort`,
      url: `http://127.0.0.1:${devPort}`,
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
