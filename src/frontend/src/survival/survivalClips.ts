import { SAMPLE_RATE, type ZzfxVoice, renderVoice } from "../audio/zzfxVoice";

interface Clip {
  frames: number;
  tones: ZzfxVoice[];
  texture?: { gain: number; smoothing: number; attack: number };
}

// Keep the original 22.05 kHz frame counts. Each patch occupies one budget slot.
const patches: Record<string, Clip> = {
  bell: {
    frames: 7122,
    tones: [
      { frequency: 440, duration: 0.323, gain: 0.308, attack: 0.026 },
      { frequency: 880, duration: 0.16, gain: 0.038, start: 0.006 },
    ],
  },
  chime: {
    frames: 4168,
    tones: [
      { frequency: 880, duration: 0.189, gain: 0.108, attack: 0.012 },
      { frequency: 1760, duration: 0.11, gain: 0.035, start: 0.008 },
    ],
  },
  cue: {
    frames: 3903,
    tones: [
      { frequency: 255, sweep: 68, duration: 0.177, gain: 0.218 },
      { frequency: 510, sweep: 136, duration: 0.07, gain: 0.016, start: 0.003 },
    ],
  },
  swing: {
    frames: 2845,
    tones: [],
    texture: { gain: 0.369, smoothing: 0.74, attack: 0.019 },
  },
  thud: {
    frames: 2867,
    tones: [
      {
        frequency: 245,
        sweep: -174,
        duration: 0.13,
        gain: 0.51,
        attack: 0.002,
      },
    ],
    texture: { gain: 0.66, smoothing: 0.37, attack: 0.001 },
  },
  steel: {
    frames: 2602,
    tones: [
      {
        frequency: 662,
        sweep: 201,
        duration: 0.118,
        gain: 0.53,
        attack: 0.001,
      },
      { frequency: 1823, sweep: -130, duration: 0.06, gain: 0.083 },
    ],
  },
  grass: {
    frames: 1213,
    tones: [],
    texture: { gain: 0.225, smoothing: 0.39, attack: 0.004 },
  },
  stone: {
    frames: 1169,
    tones: [{ frequency: 745, sweep: -370, duration: 0.053, gain: 0.077 }],
    texture: { gain: 0.362, smoothing: 0.41, attack: 0.001 },
  },
  frost: {
    frames: 1830,
    tones: [{ frequency: 2698, sweep: -580, duration: 0.044, gain: 0.025 }],
    texture: { gain: 0.093, smoothing: 0.92, attack: 0.005 },
  },
  heavy: {
    frames: 5403,
    tones: [
      {
        frequency: 91,
        sweep: -39,
        duration: 0.245,
        gain: 0.805,
        attack: 0.011,
      },
      { frequency: 273, sweep: -117, duration: 0.2, gain: 0.11, attack: 0.011 },
    ],
  },
  gate: {
    frames: 13231,
    tones: [
      {
        frequency: 206,
        sweep: -151,
        duration: 0.6,
        gain: 0.259,
        attack: 0.102,
      },
      {
        frequency: 1920,
        sweep: -1750,
        duration: 0.56,
        gain: 0.289,
        attack: 0.14,
      },
    ],
    texture: { gain: 0.17, smoothing: 0.35, attack: 0.045 },
  },
  hurt: {
    frames: 3749,
    tones: [
      {
        frequency: 166,
        sweep: -92,
        duration: 0.17,
        gain: 0.211,
        attack: 0.012,
      },
    ],
    texture: { gain: 0.072, smoothing: 0.38, attack: 0.002 },
  },
};

// Seed each buffer independently. A low pass and a slower DC tracker isolate
// the rustle or impact band without creating additional Web Audio nodes.
function addTexture(
  samples: Float32Array,
  texture: NonNullable<Clip["texture"]>,
) {
  let bits = samples.length;
  let low = 0;
  let slow = 0;
  const rise = texture.attack * SAMPLE_RATE;
  for (let i = 0; i < samples.length; i++) {
    bits = (Math.imul(1664525, bits) + 1013904223) >>> 0;
    low += texture.smoothing * (bits / 2147483648 - 1 - low);
    slow += 0.09 * (low - slow);
    const envelope = Math.min(1, i / rise) * (1 - i / samples.length);
    samples[i] += (low - slow) * texture.gain * envelope;
  }
}

export function createSurvivalClip(
  ctx: AudioContext,
  name: string,
): AudioBuffer {
  const { frames, tones, texture } = patches[name];
  const buffer = ctx.createBuffer(1, frames, SAMPLE_RATE);
  const samples = buffer.getChannelData(0);
  for (const tone of tones) renderVoice(samples, tone, "linear");
  if (texture) addTexture(samples, texture);
  return buffer;
}
