import assert from "node:assert/strict";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";

const reference = process.argv[2];
if (!reference) {
  throw new Error(
    "Usage: node tools/profiling/verify-render-parity.mjs <baseline-root> [output-dir]",
  );
}
const base = process.env.E2E_BASE_URL ?? "http://127.0.0.1:4179";
const output = resolve(process.argv[3] ?? ".cache/optimization-render-parity");
const referenceSource = resolve(reference, "src/frontend/src").replaceAll("\\", "/");
const biomePath = "systems/survival/survivalBiomes.ts";
const biomeSources = await Promise.all([
  readFile(resolve(referenceSource, biomePath), "utf8"),
  readFile(new URL(`../../src/frontend/src/${biomePath}`, import.meta.url), "utf8"),
]);
assert.equal(
  biomeSources[0].replaceAll("\r\n", "\n"),
  biomeSources[1].replaceAll("\r\n", "\n"),
  "The shared biome table must match the baseline",
);
const browser = await chromium.launch({
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
});

try {
  await mkdir(output, { recursive: true });
  for (const name of ["native", "fx", "more"]) {
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (message.type() === "error") errors.push(message.text());
    });
    try {
      const fixture = await readFile(
        new URL(`./optimization-parity/${name}.js.txt`, import.meta.url),
        "utf8",
      );
      const module = fixture.replaceAll(
        "/__optimization_reference/",
        `/@fs/${referenceSource}/`,
      );
      await page.route(`**/__optimization_probe/${name}.js`, (route) =>
        route.fulfill({ contentType: "application/javascript", body: module }),
      );
      await page.route(`**/__optimization_probe/${name}.html`, (route) =>
        route.fulfill({
          contentType: "text/html",
          body: `<!doctype html><meta charset="utf-8"><title>Optimization parity</title><script type="module" src="./${name}.js"></script>`,
        }),
      );
      // Both factories receive the same biome objects from the fixture's world.
      // Sharing this unchanged table preserves its object-identity contract.
      await page.route(
        `**/${referenceSource}/systems/survival/survivalBiomes.ts*`,
        (route) => route.fulfill({
          contentType: "application/javascript",
          body: 'export * from "/src/systems/survival/survivalBiomes.ts";',
        }),
      );
      await page.goto(`${base}/__optimization_probe/${name}.html`);
      await page.waitForFunction(() => window.emberwoodProbeResult, undefined, {
        timeout: 60_000,
      });
      const result = await page.evaluate(() => window.emberwoodProbeResult);
      const report = { result, errors, browser: browser.version() };
      await writeFile(resolve(output, `${name}.json`), JSON.stringify(report, null, 2));
      assert.deepEqual(errors, [], `${name}: browser errors`);
      assert.equal(result.ok, true, `${name}: ${result.error ?? "comparison failed"}`);
      console.log(`${name}: ${JSON.stringify(result)}`);
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
}
