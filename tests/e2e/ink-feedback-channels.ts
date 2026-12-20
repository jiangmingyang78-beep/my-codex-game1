import type { Page } from "@playwright/test";
import { expect } from "./browser-fixture";
import { openRun } from "./ink-render-fixture";

export async function verifyInkChannels({ page }: { page: Page }) {
  await openRun(page);
  const reports = await page.evaluate(async () => {
    const scene = window.__EMBERWOOD_TEST__!.getAdventureScene!()!;
    scene.game.loop.stop();
    const runtimePath = "/src/audio/audioRuntime.ts";
    const runtime = await import(runtimePath);
    runtime.unlockAudioContext();
    await runtime.lifecycleAudioContext()?.resume();
    const { state, sys } = Reflect.get(scene, "session");
    const Controller = Reflect.get(window, "inkViewFixture").vfx.constructor;
    const ink = Reflect.get(window, "inkFixture");
    ink.stage = ink.prevStage = 4;
    const context: AudioContext = runtime.runningAudioContext();
    const results = [];
    const advance = (ms: number) => {
      scene.time.preUpdate();
      scene.time.update(scene.time.now + ms, ms);
    };
    const source = context.createBufferSource.bind(context);
    const snapshot = () => JSON.stringify([state.hero.hp, state.elapsedSec, state.rngState, state.rngStreams]);
    const baseline = snapshot();
    for (const sound of ["on", "mute", "fail"]) {
      runtime.setAudioMuted(sound === "mute");
      for (const visuals of [true, false]) {
        const impacts: unknown[][] = [];
        let flushes = 0, starts = 0, failures = 0;
        const feel = { triggerImpact: (...args: unknown[]) => impacts.push(args) };
        const fx = new Controller(scene, feel, () => flushes++, false, { visuals });
        context.createBufferSource = () => {
          const node = source();
          const start = node.start.bind(node);
          node.start = (...args) => {
            if (!node.loop) {
              if (sound === "fail") {
                failures++;
                throw new Error("channel unavailable");
              }
              starts++;
            }
            start(...args);
          };
          return node;
        };
        const ev = { x: 10, y: 12, payload: { stage: 4 } };
        fx.tierShift(ev, state);
        advance(100);
        fx.rewrite(ev, state, sys, true);
        fx.resonance({ ...ev, cue: "ink.cue.tri_chain", payload: { burst: true } }, 3);
        fx.update(state, sys, 0.12, 1);
        const before = flushes;
        fx.update(state, sys, 0.01, 1.01);
        advance(149);
        const early = impacts.length;
        advance(1);
        fx.tierShift(ev, state);
        fx.rift(ev, state);
        advance(150);
        fx.tierShift(ev, state);
        const layers = !!(fx.beats && fx.fluid && fx.overlay);
        const audio = fx.audio;
        fx.destroy();
        advance(200);
        results.push({ sound, visuals, layers, before, flushes, early, impacts,
          played: starts > 0, failed: failures > 0, released: !audio.windSource,
          stable: snapshot() === baseline });
      }
    }
    context.createBufferSource = source;
    return results;
  });
  expect(reports).toHaveLength(6);
  for (const { sound, visuals, ...report } of reports) {
    expect(report, sound + "/" + visuals).toEqual({
      layers: visuals, before: 0, flushes: 1, early: 0, released: true, stable: true,
      played: sound === "on", failed: sound === "fail",
      impacts: [
        [50, { durationMs: 180, intensity: 0.0075 }, 0.045, true],
        [50, { durationMs: 150, intensity: 0.006 }, 0.04, true],
      ],
    });
  }
}
