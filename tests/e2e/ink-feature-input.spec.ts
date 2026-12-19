import { expect, test } from "./browser-fixture";
import { verifyInkChannels } from "./ink-feedback-channels";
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

test("ink feedback order across flip, resonance, delayed strike and defeat", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await openRun(page);
  const report = await page.evaluate(async () => {
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    scene.game.loop.stop();
    const path = "/src/features/ink/sim/inkCues.ts";
    const { INK_CUE, inkCue } = await import(path);
    const { state, sys } = Reflect.get(scene, "session");
    const { features, combatFeel } = Reflect.get(scene, "view");
    const fx = Reflect.get(window, "inkViewFixture").vfx;
    const ink = Reflect.get(window, "inkFixture");
    ink.stage = ink.prevStage = 4;
    const trace: unknown[] = [];
    const watch = (owner: object, method: string) => {
      const original = Reflect.get(owner, method);
      Reflect.set(owner, method, (...args: unknown[]) => {
        trace.push([method, ...args]);
        return Reflect.apply(original, owner, args);
      });
    };
    for (const method of ["playYinYang", "playBrushSweep", "playDecreeVacuumAndChime",
      "playResonance", "playDefeat", "playColorBacklash"]) watch(fx.audio, method);
    watch(fx.fluid, "burstReshape");
    watch(fx.beats, "prepareDecree");
    watch(fx.beats, "triggerDecree");
    watch(fx.beats, "triggerRevert");
    watch(combatFeel, "triggerImpact");
    const batch: unknown[] = [];
    const defeat = { type: "enemy.defeated", x: 10, y: 20, payload: {} };
    inkCue(batch, INK_CUE.flip, 10, 20, { inverted: true, modifiedCells: 2 });
    batch.push(defeat, defeat);
    inkCue(batch, INK_CUE.absorb, 10, 20, { perfect: true });
    inkCue(batch, INK_CUE.polarityBreak, 10, 20, {});
    inkCue(batch, INK_CUE.triChain, 10, 20, { burst: true });
    inkCue(batch, INK_CUE.perfectInvert, 10, 20, {});
    features.present(batch);
    const synchronous = trace.splice(0);
    scene.time.preUpdate();
    scene.time.update(scene.time.now + 150, 150);
    const strike = trace.splice(0);
    fx.update(state, sys, 0, 1);
    const invert = fx.postFx.inputs.invertFlash;
    fx.update(state, sys, 0, 1);
    const next = fx.postFx.inputs.invertFlash;
    const revert: unknown[] = [];
    inkCue(revert, INK_CUE.tier, 30, 40, { revert: true, stage: 0 });
    features.present(revert);
    return { synchronous, strike, invert, next, trace };
  });
  expect(report.synchronous).toEqual([
    ["prepareDecree", 10, 20],
    ["burstReshape", 10, 20],
    ["playYinYang"],
    ["playDecreeVacuumAndChime", 4, true],
    ["triggerImpact", 42, { durationMs: 75, intensity: 0.003 }, 0],
    ["playResonance", "break", 0],
    ["playResonance", "chain", 3],
    ["playResonance", "invert"],
    ["playDefeat"],
  ]);
  expect(report.strike).toEqual([
    ["triggerImpact", 50, { durationMs: 180, intensity: 0.0075 }, 0.045, true],
    ["triggerDecree", 10, 20, 50],
  ]);
  expect([report.invert, report.next]).toEqual([-1, 1]);
  expect(report.trace).toEqual([
    ["triggerRevert", 30, 40],
    ["triggerImpact", 35, { durationMs: 140, intensity: 0.005 }, 0.015],
    ["playColorBacklash"],
  ]);
});

for (const reducedMotion of ["no-preference", "reduce"] as const) {
  test(`silent Canvas ink impact and single invert flash (${reducedMotion})`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion });
    await page.addInitScript(() => {
      Reflect.deleteProperty(window, "AudioContext");
      Reflect.deleteProperty(window, "webkitAudioContext");
      HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
        apply(method, canvas, args) {
          return /webgl/.test(args[0]) ? null : Reflect.apply(method, canvas, args);
        },
      });
    });
    await openRun(page);
    const report = await page.evaluate(() => {
      const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
      scene.game.loop.stop();
      const { features, combatFeel } = Reflect.get(scene, "view");
      const { state, sys } = Reflect.get(scene, "session");
      const fx = Reflect.get(window, "inkViewFixture").vfx;
      Reflect.get(window, "inkFixture").stage = 4;
      const flashes: unknown[][] = [];
      Reflect.set(scene.cameras.main, "flash", (...args: unknown[]) => flashes.push(args));
      features.present([
        { type: "ink.rift_harvested", cues: ["Cue.Ink.RiftHarvest"], x: 10, y: 20, payload: {} },
        { type: "ink.cue.perfect_invert", x: 10, y: 20, payload: {} },
      ]);
      fx.update(state, sys, 0, 0);
      fx.update(state, sys, 0, 0);
      const frozen = combatFeel.consumeStepDt(16);
      scene.events.emit("update", 0, 49);
      const last = combatFeel.consumeStepDt(16);
      scene.events.emit("update", 0, 1);
      return {
        flashes, frozen, last, next: combatFeel.consumeStepDt(16),
        canvas: !("gl" in scene.game.renderer) && !fx.postFx,
        silent: !("AudioContext" in window) && !("webkitAudioContext" in window),
      };
    });
    expect(report).toEqual({
      flashes: reducedMotion === "reduce" ? [] : [[16, 236, 232, 219, true]],
      frozen: 0, last: 0, next: 16, canvas: true, silent: true,
    });
  });
}

test("ink channels preserve consecutive strikes, brush flush and disposal", verifyInkChannels);
