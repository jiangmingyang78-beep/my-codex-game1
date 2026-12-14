import { lifecycleAudioContext } from "../audio/zzfx";

function changeAudioState(
  context: AudioContext,
  action: "suspend" | "resume",
): void {
  try {
    void context[action]().catch(() => undefined);
  } catch {
    // A device can disappear between the state check and the request.
    return;
  }
}

interface PageLifecycleOptions {
  canvas: HTMLCanvasElement;
  suspend: () => void;
  resume: () => void;
  audioContexts?: () => readonly AudioContext[];
  unlockAudio: () => void;
  // Phaser rebuilds textures/pipelines before emitting its renderer restore event.
  rendererOwnsRestore?: boolean;
}

/** One suspension owner for overlapping backgrounding, BFCache and context loss. */
export function bindPageLifecycle(options: PageLifecycleOptions): {
  dispose: () => void;
  rendererRestored: () => void;
} {
  let pageHidden = false;
  let contextLost = false;
  let suspended = false;
  const pausedAudio = new Set<AudioContext>();
  const observedAudio = new Map<AudioContext, () => void>();
  const observeAudio = (): void => {
    const contexts = new Set(options.audioContexts?.());
    const shared = lifecycleAudioContext();
    if (shared) contexts.add(shared);
    for (const [context, listener] of observedAudio) {
      if (context.state !== "closed") continue;
      context.removeEventListener?.("statechange", listener);
      pausedAudio.delete(context);
      observedAudio.delete(context);
    }
    for (const context of contexts) {
      if (context.state === "closed") continue;
      const observed = observedAudio.get(context);
      if (observed) {
        observed();
        continue;
      }
      const onStateChange = (): void => {
        // A gesture unlock or Phaser focus resume may finish AFTER suspension.
        if (suspended && context.state === "running") {
          pausedAudio.add(context);
          changeAudioState(context, "suspend");
        }
      };
      observedAudio.set(context, onStateChange);
      context.addEventListener?.("statechange", onStateChange);
      onStateChange();
    }
  };
  const sync = (): void => {
    const next = document.hidden || pageHidden || contextLost;
    if (next === suspended) return;
    suspended = next;
    if (next) {
      options.suspend();
      observeAudio();
    } else {
      options.resume();
      for (const context of pausedAudio) {
        if (context.state !== "closed") changeAudioState(context, "resume");
      }
      pausedAudio.clear();
    }
  };
  const onHide = (): void => {
    pageHidden = true;
    sync();
  };
  const onShow = (): void => {
    pageHidden = false;
    sync();
  };
  const onLost = (event: Event): void => {
    event.preventDefault();
    contextLost = true;
    sync();
  };
  const rendererRestored = (): void => {
    contextLost = false;
    sync();
  };
  const onRestored = (): void => {
    if (!options.rendererOwnsRestore) rendererRestored();
  };
  const onGesture = (): void => {
    if (!suspended) {
      options.unlockAudio();
      observeAudio();
    }
  };
  document.addEventListener("visibilitychange", sync);
  window.addEventListener("pagehide", onHide);
  window.addEventListener("pageshow", onShow);
  options.canvas.addEventListener("webglcontextlost", onLost);
  options.canvas.addEventListener("webglcontextrestored", onRestored);
  const gestures = ["pointerdown", "keydown", "touchstart"] as const;
  for (const name of gestures)
    window.addEventListener(name, onGesture, { passive: true });
  observeAudio();
  sync();
  return {
    rendererRestored,
    dispose() {
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pagehide", onHide);
      window.removeEventListener("pageshow", onShow);
      options.canvas.removeEventListener("webglcontextlost", onLost);
      options.canvas.removeEventListener("webglcontextrestored", onRestored);
      for (const name of gestures) window.removeEventListener(name, onGesture);
      pausedAudio.clear();
      for (const [context, listener] of observedAudio)
        context.removeEventListener?.("statechange", listener);
      observedAudio.clear();
    },
  };
}
