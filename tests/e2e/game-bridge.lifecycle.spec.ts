import { expect, test } from "./browser-fixture";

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
    await page.locator('[data-ocid="title.adventure_button"]').click();
    await page.waitForFunction(() => window.__EMBERWOOD_TEST__?.getState().gameRunning);
  }, { timeout: 75_000 });

  const earlyInput = await page.evaluate(async () => {
    const createPath = "/src/game/createGame.ts";
    const commandPath = "/src/game/ui/commands.ts";
    const activePath = "/src/game/session/activeRun.ts";
    const storePath = "/src/game/ui/store.ts";
    const { createGame } = await import(createPath);
    const { commands } = await import(commandPath);
    const { hasPendingRun } = await import(activePath);
    const { uiStore } = await import(storePath);
    const host = document.createElement("div");
    host.style.cssText = "position:fixed;inset:0;width:1024px;height:640px";
    document.body.append(host);
    window.__BRIDGE_LIFECYCLE_PROBE__ = { host, dispose: createGame(host) };
    commands.newGame();
    return { pending: hasPendingRun(), screen: uiStore.get().screen };
  });
  expect(earlyInput).toEqual({ pending: true, screen: "playing" });
  await page.waitForFunction(() => {
    const state = window.__EMBERWOOD_TEST__?.getState();
    return state?.gameRunning && state.hud && state.fps > 0;
  });

  await page.evaluate(async () => {
    const createPath = "/src/game/createGame.ts";
    const commandPath = "/src/game/ui/commands.ts";
    const { createGame } = await import(createPath);
    const { commands } = await import(commandPath);
    const previous = window.__BRIDGE_LIFECYCLE_PROBE__!;
    const host = document.createElement("div");
    host.style.cssText = previous.host.style.cssText;
    document.body.append(host);
    window.__BRIDGE_LIFECYCLE_PROBE__ = { host, dispose: createGame(host) };
    previous.host.remove();
    previous.dispose();
    commands.newGame();
  });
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
  const afterDestroy = await page.evaluate(async () => {
    const storePath = "/src/game/ui/store.ts";
    const commandPath = "/src/game/ui/commands.ts";
    const activePath = "/src/game/session/activeRun.ts";
    const { uiStore } = await import(storePath);
    const { commands } = await import(commandPath);
    const { hasPendingRun } = await import(activePath);
    return {
      screen: uiStore.get().screen,
      pending: hasPendingRun(),
      dev: commands.dev,
      saved: await commands.save(),
    };
  });
  expect(afterDestroy).toEqual({ screen: "title", pending: false, dev: undefined, saved: false });

  await page.evaluate(async () => {
    const createPath = "/src/game/createGame.ts";
    const commandPath = "/src/game/ui/commands.ts";
    const { createGame } = await import(createPath);
    const { commands } = await import(commandPath);
    const previous = window.__BRIDGE_LIFECYCLE_PROBE__!;
    previous.dispose();
    previous.host.remove();
    const host = document.createElement("div");
    host.style.cssText = "position:fixed;inset:0;width:1024px;height:640px";
    document.body.append(host);
    window.__BRIDGE_LIFECYCLE_PROBE__ = { host, dispose: createGame(host) };
    commands.newGame();
  });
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
