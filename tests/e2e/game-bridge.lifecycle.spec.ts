import { launchAdventure } from "./launch";
import { expect, test } from "./browser-fixture";

type SmokeBridge = typeof import("../../src/frontend/tests/smokeBridge");

declare global {
  interface Window {
    __BRIDGE_LIFECYCLE_PROBE__?: {
      host: HTMLDivElement;
      dispose: () => void;
      destroyed?: boolean;
      game?: {
        destroy(removeCanvas: boolean): void;
        events: { once(event: string, listener: () => void): unknown };
      };
    };
  }
}

test("GameBridge supports early title input, host replacement, external destroy and remount", async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await test.step("Boot the Adventure title and Phaser loop", async () => {
    await page.goto("/");
    await launchAdventure(page);
    await page.waitForFunction(() => window.__EMBERWOOD_TEST__?.getState().gameRunning);
  }, { timeout: 75_000 });

  const bridgeEntry = "tests/smokeBridge.ts";
  const response = await page.request.get("/smoke-manifest.json");
  let bridgePath = "/" + bridgeEntry;
  if (!process.env.E2E_BASE_URL || response.headers()["content-type"]?.includes("application/json")) {
    expect(response.ok()).toBe(true);
    const manifest: Record<string, { file: string }> = await response.json();
    bridgePath = "/" + manifest[bridgeEntry].file;
  }

  const earlyInput = await page.evaluate(async (path) => {
    const { createGame, commands, hasPendingRun, uiStore }: SmokeBridge = await import(path);
    const host = document.createElement("div");
    host.style.cssText = "position:fixed;inset:0;width:1024px;height:640px";
    document.body.append(host);
    window.__BRIDGE_LIFECYCLE_PROBE__ = { host, dispose: createGame(host) };
    commands.newGame();
    return { pending: hasPendingRun(), screen: uiStore.get().screen };
  }, bridgePath);
  expect(earlyInput).toEqual({ pending: true, screen: "playing" });
  await page.waitForFunction(() => {
    const state = window.__EMBERWOOD_TEST__?.getState();
    return state?.gameRunning && state.hud && state.fps > 0;
  });

  await page.evaluate(async (path) => {
    const { createGame, commands }: SmokeBridge = await import(path);
    const previous = window.__BRIDGE_LIFECYCLE_PROBE__!;
    const host = document.createElement("div");
    host.style.cssText = previous.host.style.cssText;
    document.body.append(host);
    window.__BRIDGE_LIFECYCLE_PROBE__ = { host, dispose: createGame(host) };
    previous.host.remove();
    previous.dispose();
    commands.newGame();
  }, bridgePath);
  await page.waitForFunction(() => {
    const state = window.__EMBERWOOD_TEST__?.getState();
    return state?.gameRunning && state.hud && state.fps > 0;
  });

  await page.keyboard.press("KeyC");
  await expect(page.locator("[data-hud-ink]")).toContainText("1 · Faded Verdant");
  await page.evaluate(() => {
    const probe = window.__BRIDGE_LIFECYCLE_PROBE__!;
    probe.game = window.__EMBERWOOD_TEST__!.getAdventureScene!()!.game;
    probe.game.events.once("destroy", () => { probe.destroyed = true; });
    probe.game.destroy(true);
  });
  await page.waitForFunction(() =>
    window.__BRIDGE_LIFECYCLE_PROBE__?.destroyed &&
    window.__EMBERWOOD_TEST__ === undefined,
  );
  const afterDestroy = await page.evaluate(async (path) => {
    const { uiStore, commands, hasPendingRun }: SmokeBridge = await import(path);
    return {
      screen: uiStore.get().screen,
      pending: hasPendingRun(),
      dev: commands.dev,
      saved: await commands.save(),
    };
  }, bridgePath);
  expect(afterDestroy).toEqual({ screen: "title", pending: false, dev: undefined, saved: false });

  await page.evaluate(async (path) => {
    const { createGame, commands }: SmokeBridge = await import(path);
    const previous = window.__BRIDGE_LIFECYCLE_PROBE__!;
    previous.dispose();
    previous.host.remove();
    const host = document.createElement("div");
    host.style.cssText = "position:fixed;inset:0;width:1024px;height:640px";
    document.body.append(host);
    window.__BRIDGE_LIFECYCLE_PROBE__ = { host, dispose: createGame(host) };
    commands.newGame();
  }, bridgePath);
  await page.waitForFunction(() => {
    const state = window.__EMBERWOOD_TEST__?.getState();
    return state?.gameRunning && state.hud && state.fps > 0;
  });
  await page.evaluate(() => {
    const probe = window.__BRIDGE_LIFECYCLE_PROBE__!;
    probe.game = window.__EMBERWOOD_TEST__!.getAdventureScene!()!.game;
    probe.game.events.once("destroy", () => { probe.destroyed = true; });
    probe.host.remove();
    probe.dispose();
    probe.dispose();
  });
  await page.waitForFunction(() => window.__BRIDGE_LIFECYCLE_PROBE__?.destroyed);
  expect(errors).toEqual([]);
});
