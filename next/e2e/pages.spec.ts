import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const pages = [
  { name: "index", path: "/", heading: "Emberwood" },
  { name: "past", path: "/past.html", heading: "Past" },
  { name: "present", path: "/present.html", heading: "Present" },
  { name: "future", path: "/future.html", heading: "Future" },
] as const;

const viewports = [
  { width: 844, height: 390 },
  { width: 1280, height: 720 },
] as const;

// Engine fingerprints searched for in the actual script bodies the page
// loads, so renaming a chunk cannot hide an engine dependency.
// Specific fingerprints: Phaser's bundle mentions WebGLRenderer once and
// THREE twice, so those loose markers false-fire now that card 0.4 loads
// the engines on their own pages. The three marker must also survive
// tree-shaking: /three\.js/ only matches a string inside WebGLRenderer,
// so a partial three import (Matrix4/BufferGeometry) slipped past it in
// review. matrixWorldInverse/data-engine appear in three code that any
// real import keeps, and never in the Phaser bundle.
const PHASER_MARKER = /phaser\.io|Phaser v3/;
const THREE_MARKER = /matrixWorldInverse|data-engine/;

for (const viewport of viewports) {
  for (const pageInfo of pages) {
    test(`${pageInfo.name} page is ready, fits ${viewport.width}x${viewport.height}, logs no errors`, async ({
      page,
    }) => {
      const errors: string[] = [];
      const requestUrls: string[] = [];
      const scriptBodies: Promise<string>[] = [];

      page.on("console", (message) => {
        if (message.type() === "error") errors.push(`console: ${message.text()}`);
      });
      page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
      page.on("requestfailed", (request) =>
        errors.push(`requestfailed: ${request.url()} ${request.failure()?.errorText ?? ""}`),
      );
      page.on("request", (request) => requestUrls.push(request.url()));
      page.on("response", (response) => {
        if (response.status() >= 400) {
          errors.push(`response ${response.status()}: ${response.url()}`);
        }
        if (response.request().resourceType() === "script") {
          scriptBodies.push(response.text().catch(() => ""));
        }
      });

      await page.setViewportSize(viewport);
      await page.goto(pageInfo.path);
      await page.waitForFunction(() => document.body.dataset.ready === "true");

      await expect(page.locator("main#game")).toBeVisible();
      await expect(page.getByRole("heading", { name: pageInfo.heading })).toBeVisible();
      if (pageInfo.name === "index") {
        for (const era of ["Past", "Present", "Future"]) {
          await expect(page.getByRole("link", { name: era })).toBeVisible();
        }
      }

      await expect(page.locator('link[rel="icon"]')).toHaveAttribute("href", "data:,");

      // No scrolling, measured on element rects: overflow:hidden clamps
      // documentElement.scrollHeight to the viewport, so that alone
      // cannot detect content clipped outside it.
      const fit = await page.evaluate(() => {
        const rects = [...document.querySelectorAll("main#game, main#game *")].map(
          (element) => {
            const rect = element.getBoundingClientRect();
            return { top: rect.top, left: rect.left, bottom: rect.bottom, right: rect.right };
          },
        );
        return {
          rects,
          bodyScrollWidth: document.body.scrollWidth,
          bodyScrollHeight: document.body.scrollHeight,
          innerWidth: window.innerWidth,
          innerHeight: window.innerHeight,
        };
      });
      expect(fit.rects.length).toBeGreaterThan(0);
      for (const rect of fit.rects) {
        expect(rect.top).toBeGreaterThanOrEqual(-0.5);
        expect(rect.left).toBeGreaterThanOrEqual(-0.5);
        expect(rect.bottom).toBeLessThanOrEqual(fit.innerHeight + 0.5);
        expect(rect.right).toBeLessThanOrEqual(fit.innerWidth + 0.5);
      }
      expect(fit.bodyScrollWidth).toBeLessThanOrEqual(fit.innerWidth);
      expect(fit.bodyScrollHeight).toBeLessThanOrEqual(fit.innerHeight);

      expect(errors).toEqual([]);

      // Acceptance 6, asserted on what the page actually loaded.
      const scripts = (await Promise.all(scriptBodies)).join("\n");
      expect(scripts.length).toBeGreaterThan(0);
      if (pageInfo.name === "present" || pageInfo.name === "future") {
        expect(requestUrls.filter((url) => PHASER_MARKER.test(url))).toEqual([]);
        expect(PHASER_MARKER.test(scripts)).toBe(false);
      }
      if (pageInfo.name === "past") {
        expect(requestUrls.filter((url) => THREE_MARKER.test(url))).toEqual([]);
        expect(THREE_MARKER.test(scripts)).toBe(false);
      }
    });
  }
}

// vite.config.ts sets base: "./" so the build works from a subpath.
// Serving from the preview root would hide a base: "/" regression, so
// assert on the built HTML itself.
test("built pages reference assets with relative paths", () => {
  for (const pageInfo of pages) {
    const file = pageInfo.name === "index" ? "index.html" : `${pageInfo.name}.html`;
    const html = readFileSync(new URL(`../dist/${file}`, import.meta.url), "utf8");
    const assetRefs = [...html.matchAll(/(?:src|href)="([^"]*assets\/[^"]*)"/g)].map(
      (match) => match[1],
    );
    expect(assetRefs.length).toBeGreaterThan(0);
    for (const ref of assetRefs) {
      expect(ref).toMatch(/^\.\/assets\//);
    }
  }
});

// Acceptance 6 is vacuous until card 0.4 loads the engines on their own
// pages (positive assertions belong there). Until then, prove the
// fingerprints still match the installed engine bundles, so the absence
// guard cannot silently degrade into a no-op.
test("engine fingerprints match the installed bundles", () => {
  const phaser = readFileSync(
    new URL("../node_modules/phaser/dist/phaser.esm.min.js", import.meta.url),
    "utf8",
  );
  const three = readFileSync(
    new URL("../node_modules/three/build/three.module.min.js", import.meta.url),
    "utf8",
  );
  expect(PHASER_MARKER.test(phaser)).toBe(true);
  expect(THREE_MARKER.test(three)).toBe(true);
});
