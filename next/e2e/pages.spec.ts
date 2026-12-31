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
const PHASER_MARKER = /phaser/i;
const THREE_MARKER = /\bTHREE\b|three\.js|WebGLRenderer/;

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

      const scroll = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        scrollHeight: document.documentElement.scrollHeight,
        innerWidth: window.innerWidth,
        innerHeight: window.innerHeight,
      }));
      expect(scroll.scrollWidth).toBeLessThanOrEqual(scroll.innerWidth);
      expect(scroll.scrollHeight).toBeLessThanOrEqual(scroll.innerHeight);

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
