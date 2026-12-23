import { holdKey } from "./hold-key";
import { launchAdventure } from "./launch";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { expect, test } from "./browser-fixture";

const SCREENSHOT_PATH = ".cache/smoke-regression/headless-smoke.png";
const ocid = (id: string) => `[data-ocid="${id}"]`;

// On Windows, tracing the live WebGL page can block even after the locator
// resolves. Keep the action trace and the separate failure screenshot.
if (process.platform === "win32" && process.env.E2E_TARGET === "smoke" &&
    !["firefox", "webkit"].includes(process.env.E2E_BROWSER ?? "")) {
  test.use({ trace: { mode: "retain-on-failure", screenshots: false, snapshots: false } });
}

test("Headless smoke: launches Adventure, injects input, verifies state/FPS and zero console errors", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => {
    pageErrors.push(err.message);
  });

  await test.step("Start Adventure from the title screen", async () => {
    await page.goto("/");
    await launchAdventure(page);
    const newGame = page.locator(ocid("title.new_game_button"));
    await expect(newGame).toBeVisible({ timeout: 75_000 });
    await expect(newGame).toBeEnabled({ timeout: 20_000 });
    // Keyboard activation uses the same button without mouse hit testing.
    await newGame.press("Enter");
  }, { timeout: 75_000 });
  await test.step("Confirm Adventure rendered its canvas and HUD", async () => {
    const readyExpect = expect.configure({ timeout: 30_000 });
    await readyExpect(page.locator("canvas[data-test-webgl=ready]")).toBeVisible();
    await readyExpect(page.getByText(/Objective: /).first()).toBeVisible();
  }, { timeout: 30_000 });

  // Keep input down until the running game has had a chance to sample it.
  // Production has no scene hook, so cross a complete browser paint there.
  const nextRender = () => page.evaluate(async () => {
    const scene = window.__EMBERWOOD_TEST__?.getAdventureScene?.();
    if (scene) {
      await new Promise<void>((resolve) => scene.game.events.once("postrender", () => resolve()));
    } else {
      await new Promise(requestAnimationFrame);
      await new Promise(requestAnimationFrame);
    }
  });
  await holdKey(page, "KeyD", nextRender);
  await page.keyboard.press("Space");
  await nextRender();

  if (process.env.VITE_EXPOSE_TEST_HOOKS === "true") {
    await page.waitForFunction(() => {
      const state = window.__EMBERWOOD_TEST__?.getState();
      return Boolean(state?.gameRunning && state.hud && state.fps > 0);
    });
    const state = await page.evaluate(() =>
      window.__EMBERWOOD_TEST__?.getState(),
    );
    expect(state?.screen).toBe("playing");
    expect(state?.gameRunning).toBe(true);
    expect(state?.fps).toBeGreaterThan(0);
    expect(state?.hud).not.toBeNull();
    expect(state?.error).toBeNull();
    const deltas = await page.evaluate(() => {
      const game = window.__EMBERWOOD_TEST__!.getAdventureScene!()!.game;
      const observed: number[] = [];
      const capture = (_time: number, delta: number) => observed.push(delta);
      game.events.on("prestep", capture);
      for (const delta of [16, 500]) game.step(performance.now(), delta);
      game.events.off("prestep", capture);
      return observed;
    });
    expect(deltas).toEqual([16, 50]);
  } else {
    const exposed = await page.evaluate(
      () => typeof window.__EMBERWOOD_TEST__ !== "undefined",
    );
    expect(exposed).toBe(false);
  }

  mkdirSync(dirname(SCREENSHOT_PATH), { recursive: true });
  await page.screenshot({ path: SCREENSHOT_PATH });

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});
