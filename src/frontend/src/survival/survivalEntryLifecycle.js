import { bindPageLifecycle } from "../game/runtime/pageLifecycle.ts";

export function bindSurvivalLifecycle(run) {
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
}
