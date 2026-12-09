import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { expect, test } from "./browser-fixture";

const SCREENSHOT_PATH = ".cache/smoke-regression/headless-smoke.png";
const ocid = (id: string) => `[data-ocid="${id}"]`;

test("Headless smoke: launches Adventure, injects input, verifies state/FPS and zero console errors", async ({
  page,
}) => {
  // Budget separately for a cold Adventure startup and its gameplay checks.
  test.setTimeout(90_000);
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
    await page.locator(ocid("title.adventure_button")).click();
    const newGame = page.locator(ocid("title.new_game_button"));
    const titleExpect = expect.configure({ timeout: 45_000 });
    await titleExpect(newGame).toBeVisible();
    await titleExpect(newGame).toBeEnabled();
    // Keyboard activation uses the same button without mouse hit testing.
    await newGame.press("Enter", { timeout: 40_000 });
  });
  await test.step("Confirm Adventure rendered its canvas and HUD", async () => {
    const readyExpect = expect.configure({ timeout: 20_000 });
    await readyExpect(page.locator("canvas[data-test-webgl=ready]")).toBeVisible();
    await readyExpect(page.getByText(/Objective: /).first()).toBeVisible();
  });

  await page.keyboard.down("KeyD");
  await page.waitForTimeout(250);
  await page.keyboard.up("KeyD");
  await page.keyboard.press("Space");
  await page.waitForTimeout(150);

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
