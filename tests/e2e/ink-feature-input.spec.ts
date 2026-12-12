import { expect, test } from "./browser-fixture";
import { openRun } from "./ink-render-fixture";

test("registered ink bindings dispatch C/V/X/R/Z and retain the E interaction", async ({ page }) => {
  await openRun(page);
  await page.evaluate(() => {
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    const session = Reflect.get(scene, "session");
    session.setPaused(false);
  });
  const read = () => page.evaluate(() => {
    const ink = Reflect.get(window, "inkFixture");
    return { stage: ink.stage, active: ink.seal?.active === true, pending: ink.pendingScroll,
      inverted: ink.inverted, cooldown: ink.stageCooldownSec, backlash: ink.backlashSec };
  });
  for (let stage = 1; stage <= 4; stage++) {
    await page.keyboard.press("KeyC");
    await expect.poll(async () => (await read()).stage).toBe(stage);
    if (stage < 4) await expect.poll(async () => (await read()).cooldown).toBe(0);
  }
  await page.keyboard.press("KeyZ");
  await expect.poll(async () => (await read()).active).toBe(true);
  await page.keyboard.press("KeyZ");
  await expect.poll(async () => (await read()).active).toBe(false);
  await page.keyboard.press("KeyX");
  await expect.poll(async () => (await read()).pending).toBe(true);
  await page.evaluate(() => { Reflect.get(window, "inkFixture").reshapeCooldownSec = 0; });
  await page.keyboard.press("KeyR");
  await expect.poll(async () => (await read()).inverted).toBe(true);

  const cell = await page.evaluate(() => {
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    const { state, sys } = Reflect.get(scene, "session");
    const ink = Reflect.get(window, "inkFixture");
    ink.inverted = false;
    ink.scarMask.delete("2,2");
    state.elapsedSec = sys.data.balance.clock.daySec + 90;
    state.phase = "night";
    state.hero.light = 0;
    state.hero.x = state.hero.y = sys.world.tileSize * 2;
    return "2,2";
  });
  // Phaser clears JustDown on key-up. Hold until a frame consumes the edge.
  await page.keyboard.down("KeyE");
  try {
    await expect.poll(() => page.evaluate((key) => Reflect.get(window, "inkFixture").scarMask.has(key), cell)).toBe(true);
  } finally {
    await page.keyboard.up("KeyE");
  }
  await page.keyboard.press("KeyV");
  await expect.poll(async () => (await read()).stage).toBe(0);
  await expect.poll(async () => (await read()).backlash).toBeGreaterThan(0);
});

test("combat polarity reaches the browser HUD and Phaser enemy outline", async ({ page }) => {
  await openRun(page);
  const hud = page.locator("[data-hud-ink]");
  const enemyId = await page.evaluate(async () => {
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    const session = Reflect.get(scene, "session");
    const { hero } = session.state;
    const enemy = Object.values(session.state.enemiesById)[0] as { x: number; y: number; id: string };
    if (!enemy) throw new Error("Expected a resident enemy");
    enemy.x = hero.x + 27;
    enemy.y = hero.y;
    Reflect.get(window, "inkFixture").stage = 4;
    const chainPath = "/src/features/ink/sim/inkCounter.ts";
    const { recordInkChain } = await import(/* @vite-ignore */ chainPath);
    recordInkChain(session.state, "black", []);
    session.setPaused(false);
    return enemy.id;
  });
  await expect(hud.locator("[data-ink-combat-polarity]")).toBeVisible();
  await expect(hud.locator("[data-ink-chain]")).toHaveAttribute("data-ink-chain", "1");
  await expect.poll(() => page.evaluate((id) => {
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    const view = Reflect.get(scene, "view");
    const entities = scene.children.list;
    return Boolean(entities.find((entity) =>
      entity.visible && String(Reflect.get(entity, "texture")?.key).includes(":ink-edge:"),
    )) && Boolean(Reflect.get(scene, "session").state.enemiesById[id]) && Boolean(view);
  }, enemyId)).toBe(true);
  await page.keyboard.press("KeyZ");
  await expect(hud.locator("[data-ink-combat-polarity]")).toHaveText("Cinnabar");
});

test("mouse drawing records only world tiles and timeout falls back to legacy X", async ({ page }) => {
  await openRun(page);
  await page.evaluate(() => {
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    const session = Reflect.get(scene, "session");
    session.setPaused(false);
  });
  const hint = page.locator(".ink-gesture-hint");
  const canvas = await page.locator("canvas[data-test-webgl=ready]").boundingBox();
  if (!canvas) throw new Error("No adventure canvas");
  const entries = () => page.evaluate(() => {
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    return Reflect.get(scene, "session").tape.exportTape().entries;
  });
  await page.keyboard.down("KeyX");
  await expect(hint).toBeVisible();
  const x = canvas.x + canvas.width * 0.25;
  const y = canvas.y + canvas.height * 0.55;
  await page.mouse.move(x, y);
  await page.mouse.move(x + 111, y + 12, { steps: 5 });
  await page.keyboard.up("KeyX");
  await expect(hint).toBeHidden();
  await expect.poll(async () => (await entries()).find((entry) =>
    entry[1] === "command" && entry[2].type === "INK_GESTURE_CAST",
  )?.[2]).toMatchObject({
    type: "INK_GESTURE_CAST", gestureType: "slash",
    start: { x: expect.any(Number), y: expect.any(Number) },
    end: { x: expect.any(Number), y: expect.any(Number) },
  });

  await page.evaluate(() => { Reflect.get(window, "inkFixture").reshapeCooldownSec = 0; });
  await page.keyboard.down("KeyX");
  await expect(hint).toBeVisible();
  await expect(hint).toBeHidden({ timeout: 2500 });
  await page.keyboard.up("KeyX");
  await expect.poll(async () => (await entries()).filter((entry) =>
    entry[1] === "ink" && entry[2] === "reshape").length).toBe(1);
});

test("firelight cues reuse the world arc pool and fade without an enemy position", async ({ page }) => {
  await openRun(page);
  const observed = await page.evaluate(() => {
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    const view = Reflect.get(scene, "view");
    const { state } = Reflect.get(scene, "session");
    const pressure = Reflect.get(view, "pressure");
    const graph = Reflect.get(pressure, "graph");
    const arcs = Reflect.get(pressure, "arcs");
    const old = arcs[0];
    const cue = { type: "director.cue.dark_footstep", x: null, y: null, payload: { angle: Math.PI / 4, distance: 8, intensity: 0.7 } };
    for (let i = 0; i < arcs.length + 1; i++) view.features.present([cue]);
    pressure.update(state, 64, 0.01, 0.1, true);
    const drew = graph.commandBuffer.length > 0;
    pressure.update(state, 64, 0.45, 0.55, true);
    return { drew, reused: old === arcs[0], empty: graph.commandBuffer.length === 0 };
  });
  expect(observed).toEqual({ drew: true, reused: true, empty: true });
});

test("Space taps survive a skipped frame without replaying after a reset", async ({ page }) => {
  await openRun(page);
  const samples = await page.evaluate(() => {
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    const input = Reflect.get(scene, "view").keys;
    const key = Reflect.get(input, "keys").attack;
    const down = () => key.onDown(new KeyboardEvent("keydown", { code: "Space" }));
    const up = () => key.onUp(new KeyboardEvent("keyup", { code: "Space" }));
    const read = () => input.poll().attackPressed;
    input.flush();
    down();
    up();
    const tap = [read(), read()];
    down();
    const hold = [read(), read()];
    up();
    const released = read();
    down();
    up();
    input.resetAttack();
    const reset = read();
    down();
    up();
    input.flush();
    return { tap, hold, released, reset, flushed: read() };
  });
  expect(samples).toEqual({
    tap: [true, false],
    hold: [true, true],
    released: false,
    reset: false,
    flushed: false,
  });
});
