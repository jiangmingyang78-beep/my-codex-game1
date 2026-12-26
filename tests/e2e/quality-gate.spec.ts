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

async function moveWest(page: Page, touch: boolean) {
  const moved = () => expect(page.locator("#mapCoordinates")).toHaveText(/^-?[0-4], 16$/);
  if (!touch) {
    await page.locator("#game").focus();
    await page.keyboard.down("ArrowLeft");
    try {
      await moved();
    } finally {
      await page.keyboard.up("ArrowLeft");
    }
    return;
  }

  // A tap can end before the next simulation frame. Hold a real Chromium
  // touch on the D-pad until the minimap reports a different tile.
  const left = page.locator('.dpad [data-key="arrowleft"]');
  await left.tap({ trial: true });
  const box = await left.boundingBox();
  if (!box) throw new Error("Missing Survival D-pad");
  const session = await page.context().newCDPSession(page);
  try {
    await session.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
    });
    try {
      await moved();
    } finally {
      await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    }
  } finally {
    await session.detach();
  }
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

  test("Survival /survival.html starts, moves, marks, saves and resumes", async ({ page }, info) => {
    const touch = Boolean(info.project.use.hasTouch);
    const activate = (selector: string) =>
      touch ? page.locator(selector).tap() : page.locator(selector).click();
    const coordinates = page.locator("#mapCoordinates");
    const target = page.locator("#landmarkTarget");
    const expectCamp = async () => {
      await expect(page.locator("#worldSeed")).toHaveText("Seeds 52");
      await expect(page.locator("#quickbar")).toBeVisible();
      await expect(page.locator("#pause")).toBeEnabled();
    };

    await page.goto("/survival.html");
    await expect(page.locator("canvas#game")).toBeVisible();
    await expect(page.locator("#overlay, #message").first()).toBeAttached();
    await expect(page.locator("#quickbar")).toBeVisible();
    await activate("#openWorld");
    await page.locator("#seedInput").fill("52");
    await activate("#createWorld");
    await expectCamp();
    await expect(coordinates).toHaveText("5, 16");
    await expect(target).toHaveValue("camp");

    await moveWest(page, touch);
    await page.locator("#landmarkKind").selectOption("mine");
    await activate("#addLandmark");
    // Use the marked tile, since movement can span frames before release.
    await expect(target).toHaveValue(/^-?\d+,16$/);
    const marker = await target.inputValue();
    expect(Number(marker.split(",")[0])).toBeLessThan(5);
    const cell = marker.replace(",", ", ");
    await expect(coordinates).toHaveText(cell);
    await expect(page.locator("#message")).toHaveText(`Added Mine at ${cell}.`);
    await activate("#saveFarm");
    await expect(page.locator("#message")).toHaveText("Survival progress saved.");

    await page.reload();
    await expectCamp();
    await expect(coordinates).toHaveText(cell);
    await expect(target).toHaveValue(marker);
    await expect(page.locator("#landmarkBearing")).toHaveText("At Mine");
    await activate("#removeLandmark");
    await expect(target).toHaveValue("camp");
  });

  test("Forest Edge /forest-edge.html mounts the map canvas", async ({ page }) => {
    await page.goto("/forest-edge.html");
    await expectRootMounted(page);
    await expect(page.getByRole("heading", { name: "Forest Edge", exact: true })).toBeVisible();
    await expect(page.locator(".forest-map canvas[data-ready=true]")).toBeVisible();
  });
});
