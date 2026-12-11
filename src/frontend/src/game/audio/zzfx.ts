import { reserveVoice } from "@/audio/voiceBudget";
import {
  type ZzfxName,
  type ZzfxVoice,
  harvestPitchIndex,
  zzfxPreset,
} from "./zzfxPresets";

export { type ZzfxName, harvestFrequency, isZzfxName } from "./zzfxPresets";

const SAMPLE_RATE = 22_050;
const TAU = Math.PI * 2;
const buffers = new WeakMap<AudioContext, Map<string, AudioBuffer>>();
let context: AudioContext | undefined;

/** Called by the shared gesture handler, including on browsers with prefixed Web Audio. */
export function unlockAudioContext(): void {
  if (typeof window === "undefined") return;
  const Audio =
    window.AudioContext ??
    (window as Window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Audio) return;
  if (!context || context.state === "closed") {
    try {
      context = new Audio();
    } catch {
      return;
    }
  }
  if (context.state !== "running") void context.resume().catch(() => {});
}

export function runningAudioContext(): AudioContext | undefined {
  return context?.state === "running" ? context : undefined;
}

/** Includes suspended/pending contexts so lifecycle guards can observe delayed unlocks. */
export function lifecycleAudioContext(): AudioContext | undefined {
  return context;
}

/** Mix short swept voices into one PCM clip with a plucked envelope. */
function renderVoice(samples: Float32Array, voice: ZzfxVoice): void {
  const { frequency, duration, gain, wave = "sine", sweep = 0 } = voice;
  const { noise = 0, start = 0, attack = 0.004 } = voice;
  const offset = Math.round(start * SAMPLE_RATE);
  const length = Math.ceil(duration * SAMPLE_RATE);
  let phase = 0;
  for (let sample = 0; sample < length; sample += 1) {
    const time = sample / SAMPLE_RATE;
    const progress = time / duration;
    const envelope = Math.min(1, time / attack) * (1 - progress) ** 2;
    phase += (TAU * Math.max(0, frequency + sweep * progress)) / SAMPLE_RATE;
    let tone = Math.sin(phase);
    if (wave === "triangle") tone = (2 / Math.PI) * Math.asin(tone);
    if (wave === "metal") tone *= Math.cos(phase * 1.71);
    const grit = noise ? noise * (Math.random() * 2 - 1) : 0;
    samples[offset + sample] += (tone * (1 - noise) + grit) * envelope * gain;
  }
}

export function playZzfx(
  ctx: AudioContext,
  output: AudioNode,
  name: ZzfxName,
  pitchIndex = 0,
): void {
  const voiceSlot = reserveVoice(ctx, name);
  if (!voiceSlot) return;
  try {
    const pitch = name === "harvestPop" ? harvestPitchIndex(pitchIndex) : 0;
    const key = `${name}:${pitch}`;
    let cache = buffers.get(ctx);
    if (!cache) {
      cache = new Map();
      buffers.set(ctx, cache);
    }
    let buffer = cache.get(key);
    if (!buffer) {
      const voices = zzfxPreset(name, pitch);
      const length = Math.max(
        ...voices.map(
          ({ start = 0, duration }) =>
            Math.round(start * SAMPLE_RATE) + Math.ceil(duration * SAMPLE_RATE),
        ),
      );
      buffer = ctx.createBuffer(1, length, SAMPLE_RATE);
      const samples = buffer.getChannelData(0);
      for (const voice of voices) renderVoice(samples, voice);
      cache.set(key, buffer);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value =
      0.986 + ((Math.imul(voiceSlot.index + 1, 1664525) >>> 12) % 29) / 1000;
    source.connect(output);
    source.start();
    source.onended = () => {
      source.disconnect();
      voiceSlot.release();
    };
  } catch {
    voiceSlot.release();
  }
}
