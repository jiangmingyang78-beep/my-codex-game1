// @ts-check
import { setSnapshotReader } from "../game/diagnostics/report";
import { bindPageLifecycle } from "../game/runtime/pageLifecycle";
import { bindSurvivalInputs } from "./inputBindings.js";
import { wireDeps } from "./survivalWireHelper.js";

/** @param {import("./survivalRunContext").SurvivalRunContext} run */
export function launchSurvivalEntry(run) {
  bindSurvivalInputs(
    wireDeps(run, [], {
      campReach: {
        getSurvivalCamp: () => run.survivalCamp,
        canReachCell: run.canReachCell,
      },
      /** @param {NonNullable<typeof run.phase>} nextPhase */
      setPhase: (nextPhase) => {
        run.phase = nextPhase;
      },
      /** @param {NonNullable<typeof run.muted>} nextMuted */
      setMuted: (nextMuted) => {
        run.muted = nextMuted;
        run.setMuted(nextMuted);
      },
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

  run.changeMode("survival");

  run.runtimeSuspended = false;
  const lifecycle = bindPageLifecycle({
    canvas: run.canvas,
    suspend() {
      run.runtimeSuspended = true;
      run.clearGameplayInput();
      run.writeSave();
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
  if (import.meta.hot) import.meta.hot.dispose(lifecycle.dispose);

  requestAnimationFrame(run.frame);
}
