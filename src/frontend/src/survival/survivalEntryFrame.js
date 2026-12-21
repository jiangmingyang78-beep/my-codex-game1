import { liveWorld } from "../adapters/liveWorld";
import { directorDirective } from "../core/tensionDirector";
import { INK_GESTURE_FX_SEC } from "../features/ink/view/fx/inkBrushSweep";
import { createAmbientBudget } from "../systems/survival/frontierEcology.ts";
import { shelterWindLevel } from "../systems/survival/weatherSystem.ts";
import { SIZE } from "./config.js";
import { consumeSurvivalHitStop } from "./survivalImpact.js";

const monotonicTime = () => performance.now();

export function createSurvivalEntryFrame(run) {
  const ambience = createAmbientBudget();
  run.ambientQuality = 1;
  function frame(now) {
    if (run.runtimeSuspended || liveWorld?.frozen) {
      run.last = 0;
      requestAnimationFrame(frame);
      return;
    }
    const frameMs = run.last ? now - run.last : 0;
    const dt = Math.min(0.035, frameMs / 1000);
    const streaming =
      run.mode === "survival" &&
      run.phase === "play" &&
      !globalThis.document?.hidden;
    if (streaming) run.ambientQuality = ambience.sample(frameMs);
    else ambience.resetSamples();
    run.last = now;
    run.clock += dt;
    run.frameDt = dt;
    const mark = run.inkGestureMark;
    if (mark) {
      mark.age += dt;
      if (mark.age >= INK_GESTURE_FX_SEC) run.inkGestureMark = undefined;
    }
    const inkRate = run.inkGestureFrame?.() ?? 1;
    const simDt = dt * inkRate;
    if (
      run.phase !== "paused" &&
      run.phase !== "gear" &&
      run.phase !== "pack" &&
      run.phase !== "worlds" &&
      run.phase !== "tech"
    ) {
      run.tick += simDt;
    }
    if (run.phase === "play") {
      run.effects(dt);
      if (run.mode === "adventure") {
        run.dayTime = (run.dayTime + dt) % run.DAY_SECONDS;
        run.updateTime();
      }
      const remaining = consumeSurvivalHitStop(run, dt);
      if (remaining > 0) run.update(remaining * inkRate);
    } else if (run.phase === "pack") {
      if (run.getCraftJob() && run.$("packDialog").open) run.advanceCraft(dt);
    } else if (
      run.phase !== "paused" &&
      run.phase !== "gear" &&
      run.phase !== "worlds" &&
      run.phase !== "tech"
    ) {
      run.effects(dt);
    }
    if (run.phase === "play" || run.phase === "tech") {
      run.survivalViews.step(dt * 1000, run.phase === "play");
    }
    const wind =
      run.survival && run.phase === "play" && !run.muted
        ? shelterWindLevel(
            run.weatherMods.windX,
            run.survivalViews.shelterStrength,
          ) *
          (0.85 + 0.35 * directorDirective(run.survival).atmosphereIntensity)
        : 0;
    const inPines =
      import.meta.env.DEV &&
      run.survivalWind.pineSampleUrl &&
      run.player &&
      run.biomeAt(
        Math.floor(run.player.x / SIZE),
        Math.floor(run.player.y / SIZE),
      )?.plant === "pinecone";
    run.survivalWind.sync(
      run.getContext(),
      run.getMix(),
      wind,
      Boolean(inPines),
    );
    if (run.phase !== "worlds") {
      run.draw();
      run.updateWorldLookup?.(now);
    }
    if (streaming && run.phase === "play" && run.seededWorld) {
      const { x, y, dx, dy } = run.player;
      run.seededWorld.advanceChunkStream(
        Math.floor(x / SIZE),
        Math.floor(y / SIZE),
        dx,
        dy,
        monotonicTime,
      );
    }
    requestAnimationFrame(frame);
  }
  return { frame };
}
