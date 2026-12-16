import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

// Zero-regression smoke for the three mode entries. browser-fixture already
// fails the test on any pageerror or console.error; this file adds local
// static asset 404 / failed-request checks and per-entry mount assertions.
// No FPS assertions: SwiftShader frame timing is not stable on CI runners.

function trackLocalRequests(page: Page, origin: string) {
  const failures: string[] = [];
  page.on("response", (response) => {
    if (response.url().startsWith(origin) && response.status() >= 400)
      failures.push(`${response.status()} ${response.url()}`);
  });
  page.on("requestfailed", (request) => {
    const reason = request.failure()?.errorText ?? "unknown";
    // Navigations aborted by the next page.goto are not asset failures.
    if (request.url().startsWith(origin) && reason !== "net::ERR_ABORTED")
      failures.push(`FAILED ${request.url()} (${reason})`);
  });
  return failures;
}

async function expectRootMounted(page: Page) {
  await expect
    .poll(() => page.locator("#root").evaluate((root) => root.childElementCount))
    .toBeGreaterThan(0);
}

test.describe("Quality gate: entry smoke", () => {
  let localFailures: string[] = [];

  test.beforeEach(async ({ page, baseURL }) => {
    localFailures = trackLocalRequests(page, new URL(baseURL!).origin);
  });

  test.afterEach(async ({ page }) => {
    await page.waitForLoadState("networkidle").catch(() => {});
    expect(localFailures, "local static requests must not 404 or fail").toEqual([]);
  });

  test("Adventure / mounts, starts and renders the game canvas", async ({ page }, info) => {
    await page.goto("/");
    await expectRootMounted(page);
    await page.locator('[data-ocid="title.manage_saves"]').click();
    await page.locator('[data-ocid="title.new_game_button"]').waitFor();
    await page.getByRole("button", { name: "New Game", exact: true }).click();
    await expect(page.locator("#root canvas").first()).toBeVisible();

    // Phaser mounts its canvas before BootScene finishes loading the world.
    // Both desktop absence and mobile presence need a live gameplay HUD.
    await page.locator("[data-hud-top-left]").waitFor({ state: "visible" });
    await expect(page.locator("[data-adventure-canvas] canvas").first()).toBeVisible();
    const touch = page.locator("[data-adventure-touch]");
    if (!info.project.use.hasTouch) {
      await expect(touch).toHaveCount(0);
      return;
    }
    // TouchControls render on a coarse-pointer (touch) viewport and react to taps.
    await expect(touch).toBeVisible();
    for (const name of ["Move up", "Move left", "Move down", "Move right", "Attack", "Dash"])
      await expect(page.getByRole("button", { name, exact: true })).toBeVisible();
    const dash = page.getByRole("button", { name: "Dash", exact: true });
    await expect(dash).toHaveAttribute("data-dash-status", "Ready");
    await dash.tap();
    await expect
      .poll(() => dash.getAttribute("data-dash-status"), { intervals: [50] })
      .not.toBe("Ready");
    await page.getByRole("button", { name: "Attack", exact: true }).tap();
  });

  test("Survival /survival.html mounts the game canvas", async ({ page }) => {
    await page.goto("/survival.html");
    await expect(page.locator("canvas#game")).toBeVisible();
    await expect(page.locator("#overlay, #message").first()).toBeAttached();
  });

  test("Forest Edge /forest-edge.html mounts the map canvas", async ({ page }) => {
    await page.goto("/forest-edge.html");
    await expectRootMounted(page);
    await expect(page.getByRole("heading", { name: "Forest Edge", exact: true })).toBeVisible();
    await expect(page.locator(".forest-map canvas")).toBeVisible();
  });
});
