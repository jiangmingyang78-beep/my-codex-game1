import { getBrowserStorage } from "@/core";
import {
  getPlayerFeedback,
  subscribePlayerFeedback,
} from "@/core/playerFeedback";
import survivalSounds from "@/data/survivalSfx.json";
import { MUTE_STORAGE_KEY } from "../config";
import { uiStore } from "../ui/store";
import {
  type ZzfxName,
  isZzfxName,
  playZzfx,
  runningAudioContext,
  unlockAudioContext,
} from "./zzfx";

type LegacySfxName =
  | "gather"
  | "craft"
  | "hit"
  | "block"
  | "boss_phase"
  | "guard_break"
  | "pickup"
  | "nightfall"
  | "dusk"
  | "raidWind"
  | "raidGrowl"
  | "raidClose"
  | "riposte_arm"
  | "riposte_strike"
  | "ui";

export type SfxName = LegacySfxName | ZzfxName;

interface Tone {
  freq: number;
  endFreq?: number;
  start: number;
  dur: number;
  type: OscillatorType | "wind";
  attackSec?: number;
  gain: number;
}

const SOUNDS: Record<LegacySfxName, Tone[]> = {
  ...(survivalSounds as Record<keyof typeof survivalSounds, Tone[]>),
  gather: [
    {
      freq: 220,
      endFreq: 140,
      start: 0,
      dur: 0.09,
      type: "square",
      gain: 0.12,
    },
    {
      freq: 330,
      endFreq: 200,
      start: 0.05,
      dur: 0.08,
      type: "triangle",
      gain: 0.1,
    },
  ],
  craft: [
    { freq: 392, start: 0, dur: 0.09, type: "square", gain: 0.1 },
    { freq: 523, start: 0.09, dur: 0.09, type: "square", gain: 0.1 },
    { freq: 784, start: 0.18, dur: 0.16, type: "triangle", gain: 0.12 },
  ],
  hit: [
    {
      freq: 180,
      endFreq: 50,
      start: 0,
      dur: 0.14,
      type: "sawtooth",
      gain: 0.16,
    },
  ],
  block: [
    {
      freq: 1568,
      endFreq: 962,
      start: 0,
      dur: 0.11,
      type: "triangle",
      gain: 0.14,
    },
    { freq: 2319, start: 0.012, dur: 0.08, type: "sine", gain: 0.08 },
  ],
  boss_phase: [
    {
      freq: 116,
      endFreq: 43,
      start: 0,
      dur: 0.42,
      type: "triangle",
      gain: 0.2,
    },
    { freq: 76, endFreq: 37, start: 0.05, dur: 0.52, type: "sine", gain: 0.15 },
  ],
  guard_break: [
    {
      freq: 180,
      endFreq: 55,
      start: 0,
      dur: 0.19,
      type: "triangle",
      gain: 0.21,
    },
    {
      freq: 1860,
      endFreq: 640,
      start: 0.01,
      dur: 0.12,
      type: "square",
      gain: 0.13,
    },
    {
      freq: 972,
      endFreq: 282,
      start: 0.055,
      dur: 0.18,
      type: "triangle",
      gain: 0.12,
    },
  ],
  pickup: [
    { freq: 660, start: 0, dur: 0.06, type: "square", gain: 0.08 },
    { freq: 990, start: 0.06, dur: 0.09, type: "square", gain: 0.08 },
  ],
  nightfall: [
    {
      freq: 196,
      endFreq: 98,
      start: 0,
      dur: 0.7,
      type: "triangle",
      gain: 0.16,
    },
    { freq: 147, endFreq: 73, start: 0.25, dur: 0.9, type: "sine", gain: 0.14 },
  ],
  riposte_arm: [
    {
      freq: 587,
      endFreq: 880,
      start: 0,
      dur: 0.08,
      type: "triangle",
      gain: 0.14,
    },
    { freq: 1175, start: 0.04, dur: 0.09, type: "sine", gain: 0.1 },
  ],
  riposte_strike: [
    {
      freq: 320,
      endFreq: 110,
      start: 0,
      dur: 0.14,
      type: "sawtooth",
      gain: 0.18,
    },
    {
      freq: 784,
      endFreq: 523,
      start: 0.02,
      dur: 0.11,
      type: "triangle",
      gain: 0.12,
    },
  ],
  ui: [{ freq: 480, start: 0, dur: 0.05, type: "square", gain: 0.06 }],
};

const sfxOutputs = new WeakMap<AudioContext, GainNode>();
subscribePlayerFeedback(() => {
  const context = runningAudioContext();
  const output = context && sfxOutputs.get(context);
  if (context && output)
    output.gain.setTargetAtTime(
      getPlayerFeedback().volume,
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

export function isMuted(): boolean {
  return muted;
}

export function syncMuteState(): void {
  uiStore.set({ muted });
}

export function setMuted(value: boolean): void {
  muted = value;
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
  let output = sfxOutputs.get(context);
  if (!output) {
    output = context.createGain();
    output.gain.value = getPlayerFeedback().volume;
    output.connect(context.destination);
    sfxOutputs.set(context, output);
  }
  playContextSfx(context, output, name, pitchIndex);
}

export function playContextSfx(
  ctx: AudioContext,
  output: AudioNode,
  name: SfxName,
  pitchIndex = 0,
) {
  if (isZzfxName(name)) {
    playZzfx(ctx, output, name, pitchIndex);
    return;
  }
  const now = ctx.currentTime;
  for (const tone of SOUNDS[name]) {
    const gain = ctx.createGain();
    const t0 = now + tone.start;
    let source: OscillatorNode | AudioBufferSourceNode;
    let pitch: AudioParam;
    if (tone.type === "wind") {
      const noise = ctx.createBuffer(
        1,
        Math.ceil(ctx.sampleRate * tone.dur),
        ctx.sampleRate,
      );
      const samples = noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++)
        samples[i] = Math.random() * 2 - 1;
      const wind = ctx.createBufferSource();
      wind.buffer = noise;
      const filter = ctx.createBiquadFilter();
      filter.type = "bandpass";
      wind.connect(filter).connect(gain);
      source = wind;
      pitch = filter.frequency;
    } else {
      const osc = ctx.createOscillator();
      osc.type = tone.type;
      osc.connect(gain);
      source = osc;
      pitch = osc.frequency;
    }
    pitch.setValueAtTime(tone.freq, t0);
    if (tone.endFreq)
      pitch.exponentialRampToValueAtTime(tone.endFreq, t0 + tone.dur);
    if (tone.attackSec) {
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(tone.gain, t0 + tone.attackSec);
    } else gain.gain.setValueAtTime(tone.gain, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + tone.dur);
    gain.connect(output);
    source.start(t0);
    source.stop(t0 + tone.dur + 0.02);
  }
}
