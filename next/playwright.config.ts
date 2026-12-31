import { readdirSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// Card 0.3 adds the first e2e/*.dev.spec.ts. Until one exists, the dev
// project is omitted entirely so an empty dev project cannot fail the run.
// This is scoped to dev only: the built project is always present, so an
// empty built project still fails. As soon as a dev spec file appears, the
// dev project and its dev server are included automatically.
const hasDevSpecs = readdirSync(new URL("./e2e", import.meta.url)).some((name) =>
  name.endsWith(".dev.spec.ts"),
);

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
    ...(hasDevSpecs
      ? [
          {
            name: "dev",
            testMatch: /.*\.dev\.spec\.ts/,
            use: { ...devices["Desktop Chrome"], baseURL: `http://127.0.0.1:${devPort}` },
          },
        ]
      : []),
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
    ...(hasDevSpecs
      ? [
          {
            command: `pnpm dev --host 127.0.0.1 --port ${devPort} --strictPort`,
            url: `http://127.0.0.1:${devPort}`,
            reuseExistingServer: !process.env.CI,
            timeout: 120_000,
          },
        ]
      : []),
  ],
});
