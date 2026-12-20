import { launchAdventure } from "./launch";
import { readFileSync } from "node:fs";
import { Script } from "node:vm";
import type { Page } from "@playwright/test";
import { expect, test } from "./browser-fixture";

test("Scopes development saves and rejects older playtest files", async ({ page }) => {
  await page.goto("/");
  const saves = await page.evaluate(async () => {
    const corePath = "/src/core/index.ts";
    const {
      createMemoryStorage, createRun, dataFiles, getSystems, saveRun,
    } = await import(corePath);
    const sys = getSystems();
    const release = dataFiles.balance.storage;
    const playtest = sys.data.balance.storage;
    const memory = createMemoryStorage();
    const state = createRun({ seed: 42, runId: "playtest-save", systems: sys });
    if (!saveRun(memory, state, sys).ok) throw new Error("Could not build the test save");
    const current = memory.getItem(playtest.runKey);
    const old = JSON.parse(current);
    const older = JSON.stringify({ ...old, playtestGeneration: old.playtestGeneration - 1 });
    delete old.playtestGeneration;
    const original = JSON.stringify(old);
    localStorage.setItem(release.runKey, original);
    localStorage.setItem(release.runBackupKey, original);
    localStorage.setItem(release.metaKey, JSON.stringify({
      schemaVersion: 1,
      unlocks: ["unlock_ember_brazier"],
    }));
    const cache = await caches.open("emberwood-adventure-revisions");
    const url = new URL(`/__emberwood/save-revisions/${encodeURIComponent(release.runKey)}`, location.origin);
    await cache.put(url, Response.json({ savedAt: Number.MAX_SAFE_INTEGER - 1, cleared: false }));
    localStorage.setItem("emberwood-worlds", '["777"]');
    localStorage.setItem("emberwood-world-choice", "777");
    return { current, original, older, release, playtest };
  });

  expect(saves.playtest.runKey).not.toBe(saves.release.runKey);
  expect(saves.playtest.runBackupKey).not.toBe(saves.release.runBackupKey);
  expect(saves.playtest.metaKey).not.toBe(saves.release.metaKey);
  await page.reload();
  await expect(page.locator('[data-ocid="title.unlocks"]')).toContainText(/Cross-mode unlocks 0\//);
  await launchAdventure(page);
  const resume = page.getByRole("button", { name: "Continue Game" });
  await expect(resume).toBeDisabled();

  for (const json of [saves.original, saves.older, saves.current]) {
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.getByRole("button", { name: "Import Save" }).click(),
    ]);
    await chooser.setFiles({
      name: "playtest.json",
      mimeType: "application/json",
      buffer: Buffer.from(json),
    });
    await page.getByRole("button", { name: "Confirm Import" }).click();
    if (json !== saves.current) {
      await expect(page.getByRole("status")).toHaveText(/different playtest generation/);
      await expect(resume).toBeDisabled();
    }
  }

  await expect(resume).toBeEnabled();
  const slots = await page.evaluate(({ release, playtest }) => ({
    releaseRun: localStorage.getItem(release.runKey),
    releaseBackup: localStorage.getItem(release.runBackupKey),
    playtestRun: localStorage.getItem(playtest.runKey),
  }), saves);
  expect(slots.releaseRun).toBe(saves.original);
  expect(slots.releaseBackup).toBe(saves.original);
  expect(JSON.parse(slots.playtestRun!).state.runId).toBe("playtest-save");

  await page.goto("/survival.html");
  await expect(page.locator("#worldSeed")).not.toContainText("777");
  await page.locator("#openWorld").click();
  await expect(page.locator('#savedWorlds option[value="777"]')).toHaveCount(0);
  await page.locator("#seedInput").fill("42");
  await page.locator("#createWorld").click();
  await expect(page.locator("#worldSeed")).toContainText("42");
  await page.reload();
  await expect(page.locator("#worldSeed")).toContainText("42");
  expect(await page.evaluate(() => localStorage.getItem("emberwood-world-choice"))).toBe("777");
});

test("Full Adventure regression", async ({ page, baseURL }) => {
  const filename = "src/frontend/tests/adventure-regression.js";
  // The old script is the asymptomatic expression used by wright Cli.
  const run: (page: Page, baseURL?: string) => Promise<string> = new Script(
    readFileSync(filename, "utf8"),
    { filename },
  ).runInThisContext();
  console.log(await run(page, baseURL));
});

async function openCombatScene(page: Page) {
  await page.goto("/");
  await launchAdventure(page);
  await page.waitForFunction(() => !!Reflect.get(window, "Phaser"));
  await page.evaluate(() => {
    const proto = Reflect.get(window, "Phaser").Scenes.Systems.prototype;
    const step = proto.step;
    proto.step = function (...args: unknown[]) {
      if (this.scene.view?.combatFeel) {
        Reflect.set(window, "timingScene", this.scene);
        proto.step = step;
      }
      return step.apply(this, args);
    };
  });
  await page.locator('[data-ocid="title.new_game_button"]').click();
  await page.waitForFunction(() => !!Reflect.get(window, "timingScene"));
}

test("combat timing follows scene updates and resets with the view", async ({ page }) => {
  await openCombatScene(page);
  const report = await page.evaluate(async () => {
    const path = "/src/core/events.ts";
    const { EVT, makeEvent } = await import(path);
    const scene = Reflect.get(window, "timingScene");
    scene.game.loop.stop();
    const view = Reflect.get(scene, "view");
    const feel = view.combatFeel;
    const labels: string[] = [];
    feel.spawnFloatingNumber = (_x: number, _y: number, _text: string, kind: string) => labels.push(kind);
    const tick = (dt: number) => {
      scene.events.emit("update", 0, dt);
      return feel.consumeStepDt(16);
    };
    const hit = makeEvent(EVT.hit, 1, 2, { kind: "slash", damage: 8 });
    const crit = makeEvent(EVT.hit, 1, 2, { damage: 9, crit: true });
    const hurt = makeEvent(EVT.hit, 1, 2, { kind: "hurt", amount: 4 });
    const death = makeEvent(EVT.enemyDefeated);
    tick(300);
    const check = (events: unknown[], ms: number) => {
      feel.processEvents(events);
      const trace = [tick(ms - 1), tick(1)];
      feel.triggerHitstop(55);
      trace.push(tick(119));
      tick(1);
      return trace;
    };
    const traces = [
      check([hit, crit, hurt, death], 32),
      check([hurt], 65),
      check([death], 55),
      check([makeEvent(EVT.COMBAT_RIPOSTE_ARMED)], 45),
    ];
    feel.triggerHitstop(125, true);
    feel.triggerHitstop(60, true);
    const forced = [tick(124), tick(1), tick(55)];
    feel.triggerHitstop(32);
    forced.push(tick(1));
    const Controller = feel.constructor;
    feel.destroy();
    const fresh = new Controller(scene);
    const next = fresh.consumeStepDt(16);
    fresh.destroy();
    const reduced = new Controller(scene, { reducedMotion: true });
    const zoom = scene.cameras.main.zoom;
    reduced.triggerImpact(125, { intensity: 0.008, durationMs: 170 }, 0.05, true);
    const reducedStep = reduced.consumeStepDt(16);
    const stableZoom = scene.cameras.main.zoom === zoom;
    view.combatFeel = reduced;
    const steps: number[] = [];
    const advance = scene.session.advance.bind(scene.session);
    scene.session.advance = (sec: number, ...rest: unknown[]) => {
      steps.push(sec);
      return advance(sec, ...rest);
    };
    scene.setScreen("paused");
    tick(100);
    scene.update(100, 16);
    scene.setScreen("playing");
    tick(24);
    scene.update(124, 16);
    const frozenCalls = steps.length;
    tick(1);
    scene.update(125, 16);
    reduced.destroy();
    return { traces, labels, forced, next, reducedStep, stableZoom, frozenCalls, steps };
  });
  expect(report.traces).toEqual(Array(4).fill([0, 16, 16]));
  expect(report.labels).toEqual(["normal", "crit", "heroHurt", "heroHurt", "crit"]);
  expect(report.forced).toEqual([0, 16, 16, 0]);
  expect(report.next).toBe(16);
  expect(report.reducedStep).toBe(0);
  expect(report.stableZoom).toBe(true);
  expect(report.frozenCalls).toBe(0);
  expect(report.steps).toEqual([0.016]);
});

test("combat camera and flash execute independently and release the fitted zoom", async ({ page }) => {
  await openCombatScene(page);
  const report = await page.evaluate(() => {
    const scene = Reflect.get(window, "timingScene");
    scene.game.loop.stop();
    const feel = scene.view.combatFeel;
    const camera = scene.cameras.main;
    const shakes: unknown[][] = [];
    camera.shake = (...args: unknown[]) => shakes.push(args);
    const flashes: number[] = [];
    feel.setHeroTarget({scene, setTintFill: (color: number) => flashes.push(color)});
    feel.processEvents([{type: "combat.riposte_armed", x: 1, y: 2, payload: {elements: []}}]);
    const sync = () => feel.syncHudOverlays(scene.session.state, scene.session.sys, 0);
    scene.events.emit("update", 0, 109);
    sync();
    scene.events.emit("update", 0, 1);
    sync();
    const base = feel.baseCameraZoom;
    const spec = { durationMs: 170, intensity: 0.008 };
    feel.triggerImpact(125, spec, 0.05, true);
    const peak = camera.zoom / base;
    const fitted = feel.baseCameraZoom;
    scene.events.emit("update", 0, 160);
    const recovered = camera.zoom;
    feel.destroy();
    const quiet = new feel.constructor(scene, { shakeEnabled: false });
    quiet.triggerImpact(60, spec, 0.06, true);
    const quietPeak = camera.zoom / base;
    quiet.destroy();
    return { shakes, flashes, peak, base, fitted, recovered, quietPeak, reset: camera.zoom };
  });
  expect(report.shakes).toEqual([[170, 0.008, true]]);
  expect(report.flashes).toEqual([0xffd43b]);
  expect(report.peak).toBeCloseTo(1.05);
  expect(report.quietPeak).toBeCloseTo(1.06);
  expect([report.fitted, report.recovered, report.reset]).toEqual(Array(3).fill(report.base));
});

test("scenery orders terrain, particles and chemistry audio independently", async ({ page }) => {
  await openCombatScene(page);
  const trace = await page.evaluate(async () => {
    const scene = Reflect.get(window, "timingScene");
    scene.game.loop.stop();
    const path = "/src/audio/audioRuntime.ts";
    const audio = await import(path);
    audio.unlockAudioContext();
    await audio.lifecycleAudioContext()?.resume();
    const context: AudioContext = audio.runningAudioContext();
    // Cross the 40 ms voice budget between events to isolate batch deduplication.
    let now = context.currentTime;
    Object.defineProperty(context, "currentTime", { get: () => now });
    const scenery = scene.view.scenery;
    const log: unknown[] = [];
    scenery.view.terrain.apply = (event: { x: number }) => { now += 0.1; log.push(event.x); };
    scenery.view.terrain.flush = () => log.push("flush");
    scenery.fx.emit = ({ type, payload }: { type: string; payload: { color: string; count: number } }) =>
      log.push([type, payload.color, payload.count ?? null]);
    const source = context.createBufferSource.bind(context);
    context.createBufferSource = () => {
      log.push("sound");
      return source();
    };
    const event = (type: string, x: number) => ({ type, x, y: 20, payload: { stage: 4 } });
    scenery.holdTerrain();
    scenery.emit([
      ...[1, 2, 3, 4, 5].map(x => event("element.cue.steam_burst", x)),
      event("element.cue.shatter", 6),
      event("element.cue.flash_freeze", 7),
    ]);
    log.push("held");
    scenery.flushTerrain();
    audio.setAudioMuted(true);
    scenery.emit([event("element.cue.steam_burst", 8)]);
    audio.setAudioMuted(false);
    context.createOscillator = () => {
      log.push("device failure");
      throw new Error("unavailable oscillator");
    };
    scenery.emit([event("element.cue.crystal_form", 9), event("element.cue.steam_burst", 10)]);
    return log;
  });
  const steam = ["element.steam", "#f5f1df", 4];
  expect(trace).toEqual([
    1, steam, "sound", 2, steam, 3, steam, 4, steam, 5,
    6, ["combat.hit", "#91cbf0", null], "sound", 7, ["combat.hit", "#b6edff", null],
    "held", "flush", 8, steam, "flush",
    9, ["camp.ember", "#62cbd3", 5], "device failure", 10, steam, "sound", "flush",
  ]);
});
