import { reserveVoice } from "@/audio/voiceBudget";
import survivalSounds from "@/data/survivalSfx.json";

export type LegacySfxName =
  | "gather"
  | "craft"
  | "block"
  | "boss_phase"
  | "guard_break"
  | "pickup"
  | "nightfall"
  | "dusk"
  | "raidWind"
  | "raidGrowl"
  | "raidClose"
  | "sanityWhisper"
  | "coldWarning"
  | "stormWarning"
  | "riposte_arm"
  | "riposte_strike"
  | "ui";

interface Tone {
  freq: number;
  endFreq?: number;
  start: number;
  dur: number;
  type: OscillatorType | "wind";
  attackSec?: number;
  gain: number;
}

const { procedural: _procedural, ...legacySounds } = survivalSounds;

const SOUNDS: Record<LegacySfxName, Tone[]> = {
  ...(legacySounds as Record<keyof typeof legacySounds, Tone[]>),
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

export function playLegacySfx(
  ctx: AudioContext,
  output: AudioNode,
  name: LegacySfxName,
): void {
  const now = ctx.currentTime;
  for (const [i, tone] of SOUNDS[name].entries()) {
    const slot = reserveVoice(ctx, `${name}/${i}`);
    if (!slot) continue;
    startTone(ctx, output, tone, now, slot);
  }
}

function startTone(
  ctx: AudioContext,
  output: AudioNode,
  tone: Tone,
  now: number,
  slot: NonNullable<ReturnType<typeof reserveVoice>>,
): void {
  const gain = ctx.createGain();
  const t0 = now + tone.start;
  let source: OscillatorNode | AudioBufferSourceNode;
  let pitch: AudioParam;
  let filter: BiquadFilterNode | undefined;
  if (tone.type === "wind") {
    const noise = ctx.createBuffer(
      1,
      Math.ceil(ctx.sampleRate * tone.dur),
      ctx.sampleRate,
    );
    const samples = noise.getChannelData(0);
    let value = slot.index + 1;
    for (let i = 0; i < samples.length; i++) {
      value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
      samples[i] = value / 2147483648 - 1;
    }
    const wind = ctx.createBufferSource();
    wind.buffer = noise;
    filter = ctx.createBiquadFilter();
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
  const drift = 0.984 + (Math.imul(slot.index + 1, 1597334677) >>> 27) * 0.001;
  pitch.setValueAtTime(tone.freq * drift, t0);
  if (tone.endFreq)
    pitch.exponentialRampToValueAtTime(tone.endFreq * drift, t0 + tone.dur);
  if (tone.attackSec) {
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(tone.gain, t0 + tone.attackSec);
  } else gain.gain.setValueAtTime(tone.gain, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + tone.dur);
  gain.connect(output);
  source.onended = () => {
    source.disconnect();
    gain.disconnect();
    filter?.disconnect();
    slot.release();
  };
  source.start(t0);
  source.stop(t0 + tone.dur + 0.02);
}
