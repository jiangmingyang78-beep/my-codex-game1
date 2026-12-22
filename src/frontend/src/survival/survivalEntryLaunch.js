// @ts-check
import { bindCamp } from "../adapters/campActions";
import { liveWorld } from "../adapters/liveWorld";
import { sourceFrozen } from "../adapters/storage/freeze";
import { subscribeAudioMute } from "../audio/audioRuntime";
import { brushCutoff, playProceduralCue } from "../audio/proceduralSounds";
import { INK_GESTURE } from "../features/ink/sim/inkAbilityConfig";
import { InkGestureInput } from "../features/ink/view/input/inkGestureInput";
import { setSnapshotReader } from "../game/diagnostics/report";
import { bindPageLifecycle } from "../game/runtime/pageLifecycle";
import { SIZE } from "./config.js";
import { survivalInkState } from "./inkCombat.js";
import { castSurvivalInkGesture } from "./inkGestureCast.js";
import { bindSurvivalInputs } from "./inputBindings.js";
import { wireDeps } from "./survivalWireHelper.js";

/** @param {import("./survivalRunContext").SurvivalRunContext} run */
export function launchSurvivalEntry(run) {
  const unsubscribeMute = subscribeAudioMute((muted) => {
    run.muted = muted;
  });
  bindSurvivalInputs(
    wireDeps(run, [], {
      campReach: {
        getSurvivalCamp: () => run.survivalCamp,
        canReachCell: run.canReachCell,
      },
      /** @param {NonNullable<typeof run.phase>} nextPhase */
      setPhase: (nextPhase) => {
        if (nextPhase !== "play") run.eatReceipt.cancel();
        run.phase = nextPhase;
      },
      setMuted: run.setMuted,
      /** @param {NonNullable<typeof run.autoAttackEnabled>} next */
      setAutoAttackEnabled: (next) => {
        run.autoAttackEnabled = next;
      },
      /** @param {NonNullable<typeof run.shakeEnabled>} next */
      setShakeEnabled: (next) => {
        run.shakeEnabled = next;
      },
      /** @param {NonNullable<typeof run.attackBuffer>} val */
      setAttackBuffer: (val) => {
        run.attackBuffer = val;
      },
      /** @param {NonNullable<typeof run.interactionBuffered>} val */
      setInteractionBuffered: (val) => {
        run.interactionBuffered = val;
      },
      clearDiscoveryTimer: () => clearTimeout(run.discoveryTimer),
    }),
  );

  setSnapshotReader(() => ({
    mode: "Survival",
    schemaVersion: run.SAVE_VERSION,
    phase: run.phase,
    seed: run.survival?.seed,
    ageSec: run.survival ? Math.floor(run.survival.age) : undefined,
    day: run.dailyClock?.day,
    weather: run.weatherMods?.name,
    raidStage: run.survival?.raid?.stage,
    hero: run.player
      ? {
          x: Math.round(run.player.x),
          y: Math.round(run.player.y),
          hp: run.player.hp,
        }
      : undefined,
  }));

  if (liveWorld) {
    const seed = liveWorld.raw
      ? JSON.parse(liveWorld.raw).survival.seed
      : run.randomWorldId();
    run.changeMode("survival", String(seed));
    liveWorld.readDay = () => run.dailyClock.day;
    bindCamp(run, liveWorld);
  } else run.changeMode("survival");

  const brush = new InkGestureInput({
    canvas: run.canvas,
    brushSound(speed) {
      if (!run.muted)
        playProceduralCue(run.getContext(), run.getMix(), "inkBrush", {
          cutoff: brushCutoff(speed),
        });
    },
    canUse: () =>
      run.mode === "survival" &&
      run.phase === "play" &&
      !run.runtimeSuspended &&
      !sourceFrozen(),
    ready: () => !(survivalInkState(run)?.cooldown > 0),
    tileSize: SIZE,
    toWorld: (x, y) => {
      const bounds = run.canvas.getBoundingClientRect();
      return {
        x: run.camera.x + ((x - bounds.left) * run.canvas.width) / bounds.width,
        y:
          run.camera.y + ((y - bounds.top) * run.canvas.height) / bounds.height,
      };
    },
  });
  function freezeInput() {
    brush.cancel();
    run.clearGameplayInput();
  }
  if (liveWorld) window.addEventListener("emberwood:freeze", freezeInput);
  run.inkGestureFrame = () => {
    if (run.mode !== "survival" || run.phase !== "play") {
      brush.cancel();
      return 1;
    }
    const cast = brush.take();
    if (cast) castSurvivalInkGesture(run, cast);
    return brush.active ? INK_GESTURE.survivalRate : 1;
  };
  run.runtimeSuspended = false;
  const lifecycle = bindPageLifecycle({
    canvas: run.canvas,
    suspend() {
      run.runtimeSuspended = true;
      freezeInput();
      if (!liveWorld?.frozen && !sourceFrozen()) run.writeSave();
    },
    resume() {
      run.last = 0;
      run.runtimeSuspended = false;
    },
    audioContexts: () => {
      const context = run.getContext();
      return context ? [context] : [];
    },
    unlockAudio: run.unlockAudio,
  });
  if (import.meta.hot)
    import.meta.hot.dispose(() => {
      window.removeEventListener("emberwood:freeze", freezeInput);
      run.eatReceipt.cancel();
      unsubscribeMute();
      brush.destroy();
      lifecycle.dispose();
    });

  const world = liveWorld;
  if (!world) requestAnimationFrame(run.frame);
  else
    requestAnimationFrame((now) => {
      try {
        run.draw();
        world.painted(run.canvas, run.serializeSave);
        run.frame(now);
      } catch (error) {
        world.fail(error);
      }
    });
}
