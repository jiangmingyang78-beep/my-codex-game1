import {
  getPlayerFeedback,
  subscribePlayerFeedback,
} from "@/core/playerFeedback";
import { MUTE_STORAGE_KEY } from "@/game/config";

interface AudioMix {
  readonly context: AudioContext;
  readonly sfxGain: GainNode;
  readonly musicGain: GainNode;
  readonly ambienceGain: GainNode;
  readonly master: GainNode;
}

let mix: AudioMix | undefined;
let resuming: AudioContext | undefined;
let muted = readMute();
const listeners = new Set<(value: boolean) => void>();

function readMute(): boolean {
  try {
    return (
      typeof window !== "undefined" &&
      window.localStorage.getItem(MUTE_STORAGE_KEY) === "1"
    );
  } catch {
    return false;
  }
}

export function isAudioMuted(): boolean {
  return muted;
}

function volume(): number {
  return muted ? 0 : getPlayerFeedback().volume;
}

function syncVolume(): void {
  if (!mix || mix.context.state === "closed") return;
  try {
    mix.master.gain.setTargetAtTime(volume(), mix.context.currentTime, 0.02);
  } catch {
    // A disconnected device can invalidate an existing graph.
    discard(mix.context);
  }
}

function updateMute(value: boolean): void {
  if (value === muted) return;
  muted = value;
  syncVolume();
  for (const notify of listeners) notify(value);
}

export function setAudioMuted(value: boolean): void {
  updateMute(value);
  try {
    window.localStorage.setItem(MUTE_STORAGE_KEY, value ? "1" : "0");
  } catch {
    // Private storage may be unavailable. The in-memory mix still works.
    return;
  }
}

export function subscribeAudioMute(
  listener: (value: boolean) => void,
): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function onStorage(event: StorageEvent): void {
  if (event.key === MUTE_STORAGE_KEY) updateMute(event.newValue === "1");
  else if (event.key === null) updateMute(false);
}

const unsubscribe = subscribePlayerFeedback(syncVolume);
if (typeof window !== "undefined")
  window.addEventListener?.("storage", onStorage);

function createMix(context: AudioContext): AudioMix {
  const master = context.createGain();
  master.gain.value = volume();
  const limiter = context.createDynamicsCompressor();
  limiter.threshold.value = -13;
  limiter.ratio.value = 6;
  master.connect(limiter);
  limiter.connect(context.destination);
  const bus = () => {
    const gain = context.createGain();
    gain.connect(master);
    return gain;
  };
  return {
    context,
    master,
    sfxGain: bus(),
    musicGain: bus(),
    ambienceGain: bus(),
  };
}

function discard(context: AudioContext): void {
  if (mix?.context === context) mix = undefined;
  if (resuming === context) resuming = undefined;
  try {
    if (context.state !== "closed") void context.close().catch(() => undefined);
  } catch {
    return;
  }
}

/** Never creates a device. Music and looping ambience can stay connected while muted. */
export function runningAudioMix(): AudioMix | undefined {
  return mix?.context.state === "running" ? mix : undefined;
}

export function runningAudioContext(): AudioContext | undefined {
  return runningAudioMix()?.context;
}

/** Includes pending unlocks so a late statechange cannot leak audio in the background. */
export function lifecycleAudioContext(): AudioContext | undefined {
  return mix?.context.state === "closed" ? undefined : mix?.context;
}

export function unlockAudioContext(): void {
  if (
    typeof window === "undefined" ||
    (typeof document !== "undefined" && document.hidden)
  )
    return;
  let context = lifecycleAudioContext();
  try {
    if (!context) {
      const Audio =
        window.AudioContext ??
        (window as Window & { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!Audio) return;
      context = new Audio();
      mix = createMix(context);
    }
    if (context.state === "running" || context === resuming) return;
    resuming = context;
    const done = () => {
      if (resuming === context) resuming = undefined;
    };
    void context.resume().then(done, done);
  } catch {
    if (context) discard(context);
  }
}

const gestures = ["pointerdown", "keydown", "touchstart"] as const;
let bindings = 0;
export function bindAudioUnlock(): () => void {
  if (typeof window === "undefined") return () => undefined;
  const target = window;
  if (++bindings === 1)
    for (const name of gestures)
      target.addEventListener(name, unlockAudioContext, { passive: true });
  let bound = true;
  return () => {
    if (!bound) return;
    bound = false;
    if (--bindings === 0)
      for (const name of gestures)
        target.removeEventListener(name, unlockAudioContext);
  };
}

/** Device failures must not abort an input handler or a render step. */
export function withSoundEffect(
  play: (ctx: AudioContext, output: GainNode) => void,
): void {
  const active = runningAudioMix();
  if (!active || volume() <= 0) return;
  try {
    play(active.context, active.sfxGain);
  } catch {
    return;
  }
}

if (import.meta.hot)
  import.meta.hot.dispose(() => {
    unsubscribe();
    listeners.clear();
    if (typeof window !== "undefined") {
      window.removeEventListener("storage", onStorage);
      for (const name of gestures)
        window.removeEventListener(name, unlockAudioContext);
    }
    if (mix) discard(mix.context);
  });
