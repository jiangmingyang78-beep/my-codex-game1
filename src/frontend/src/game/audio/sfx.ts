import {
  type ProceduralSound,
  isProceduralSound,
  playProceduralCue,
} from "@/audio/proceduralSounds";
import { getBrowserStorage } from "@/core";
import {
  getPlayerFeedback,
  subscribePlayerFeedback,
} from "@/core/playerFeedback";
import { MUTE_STORAGE_KEY } from "../config";
import { uiStore } from "../ui/store";
import { type LegacySfxName, playLegacySfx } from "./legacySfx";
import {
  type ZzfxName,
  isZzfxName,
  playZzfx,
  runningAudioContext,
  unlockAudioContext,
} from "./zzfx";

export type SfxName = LegacySfxName | "hit" | ZzfxName | ProceduralSound;

const sfxOutputs = new WeakMap<AudioContext, GainNode>();
subscribePlayerFeedback(() => {
  const context = runningAudioContext();
  const output = context && sfxOutputs.get(context);
  if (context && output)
    output.gain.setTargetAtTime(
      muted ? 0 : getPlayerFeedback().volume,
      context.currentTime,
      0.025,
    );
});
let muted = readMuted();
let gestureBound = false;

function readMuted(): boolean {
  try {
    return getBrowserStorage()?.getItem(MUTE_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

/** Creates/resumes the AudioContext on the first real user gesture (autoplay policy). */
export function bindAudioUnlock(): () => void {
  if (gestureBound || typeof window === "undefined") return () => undefined;
  gestureBound = true;
  const events = ["pointerdown", "keydown", "touchstart"] as const;
  for (const name of events)
    window.addEventListener(name, unlockAudioContext, { passive: true });
  return () => {
    for (const name of events)
      window.removeEventListener(name, unlockAudioContext);
    gestureBound = false;
  };
}

export function syncMuteState(): void {
  uiStore.set({ muted });
}

function setMuted(value: boolean): void {
  muted = value;
  const ctx = runningAudioContext();
  if (ctx)
    sfxOutputs
      .get(ctx)
      ?.gain.setTargetAtTime(
        value ? 0 : getPlayerFeedback().volume,
        ctx.currentTime,
        0.02,
      );
  try {
    getBrowserStorage()?.setItem(MUTE_STORAGE_KEY, value ? "1" : "0");
  } catch {
    // Storage may be unavailable; the toggle still works for this session.
  }
  uiStore.set({ muted });
}

export function toggleMuted(): void {
  setMuted(!muted);
}

/** Plays a short generated effect. Silent until a gesture unlocked the context, or when muted. */
export function playSfx(name: SfxName, pitchIndex = 0): void {
  const context = runningAudioContext();
  if (muted || !context) return;
  playContextSfx(context, sfxOutput(context), name, pitchIndex);
}

export function playProceduralSfx(
  name: ProceduralSound,
  options?: Parameters<typeof playProceduralCue>[3],
): void {
  const ctx = runningAudioContext();
  if (muted || !ctx || getPlayerFeedback().volume <= 0) return;
  playProceduralCue(ctx, sfxOutput(ctx), name, options);
}

function sfxOutput(context: AudioContext) {
  let output = sfxOutputs.get(context);
  if (!output) {
    output = context.createGain();
    output.gain.value = getPlayerFeedback().volume;
    output.connect(context.destination);
    sfxOutputs.set(context, output);
  }
  return output;
}

export function playContextSfx(
  ctx: AudioContext,
  output: AudioNode,
  name: SfxName,
  pitchIndex = 0,
) {
  if (ctx.state !== "running") return;
  if (isProceduralSound(name) || name === "hit") {
    playProceduralCue(ctx, output, name === "hit" ? "materialFlesh" : name);
    return;
  }
  if (isZzfxName(name)) {
    playZzfx(ctx, output, name, pitchIndex);
    return;
  }
  playLegacySfx(ctx, output, name);
}
