import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { expect, test } from "./browser-fixture";

const SCREENSHOT_PATH = ".cache/smoke-regression/headless-smoke.png";
const ocid = (id: string) => `[data-ocid="${id}"]`;

test("Headless smoke: launches Adventure, injects input, verifies state/FPS and zero console errors", async ({
  page,
}) => {
  // The first New Game click can take most of the standard test budget on
  // Windows CI. Leave time for Adventure's readiness and gameplay checks.
  test.setTimeout(60_000);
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
    await page.locator(ocid("title.new_game_button")).click({ timeout: 40_000 });
  });
  await test.step("Confirm Adventure rendered its canvas and HUD", async () => {
    await expect(page.locator("canvas[data-test-webgl=ready]")).toBeVisible();
    await expect(page.getByText(/Objective: /).first()).toBeVisible();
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

test("DEV tape export, import and seek reproduce the displayed live tick", async ({page})=>{
  await page.goto("/");
  await page.locator(ocid("title.adventure_button")).click();
  await page.locator(ocid("title.new_game_button")).click();
  await expect(page.locator("canvas[data-test-webgl=ready]")).toBeVisible();
  await expect(page.locator("[data-hud-ink]")).toContainText("0 · Natural");
  await page.keyboard.down("KeyD");
  await page.keyboard.down("KeyC");
  await expect(page.locator("[data-hud-ink]")).toContainText("1 · Faded Verdant");
  await page.keyboard.up("KeyC");
  await page.keyboard.up("KeyD");
  await page.keyboard.press("Backquote");
  const panel = page.getByRole("group",{name:"Command tape"});
  const downloadEvent=page.waitForEvent("download");
  await panel.getByText("Export tape JSON").click();
  const download=await downloadEvent;
  const status=panel.locator("output");
  const end=await status.innerText();
  expect(end).toMatch(/^Tick [1-9]\d* .* [0-9a-f]{8}$/);
  await panel.getByLabel("Target tick").fill("0");
  await panel.getByText("Seek to tick").click();
  await expect(status).toContainText("Tick 0 ·");
  const chooser=page.waitForEvent("filechooser");
  await panel.getByText("Import and replay").click();
  await (await chooser).setFiles((await download.path())!);
  await expect(status).toHaveText(end);
  await panel.getByLabel("Target tick").fill("1");
  await panel.getByText("Seek to tick").click();
  await expect(status).toContainText("Tick 1 ·");
});
