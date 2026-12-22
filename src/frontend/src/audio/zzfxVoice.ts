export const SAMPLE_RATE = 22_050;
const TAU = Math.PI * 2;

export interface ZzfxVoice {
  frequency: number;
  duration: number;
  gain: number;
  wave?: "sine" | "triangle" | "metal";
  sweep?: number;
  noise?: number;
  start?: number;
  attack?: number;
}

/** Mix short swept voices into one PCM clip with a plucked envelope. */
export function renderVoice(
  samples: Float32Array,
  voice: ZzfxVoice,
  decay: "linear" | "quadratic" = "quadratic",
): void {
  const { frequency, duration, gain, wave = "sine", sweep = 0 } = voice;
  const { noise = 0, start = 0, attack = 0.004 } = voice;
  const offset = Math.round(start * SAMPLE_RATE);
  const length = Math.min(
    samples.length - offset,
    Math.ceil(duration * SAMPLE_RATE),
  );
  let phase = 0;
  for (let sample = 0; sample < length; sample += 1) {
    const time = sample / SAMPLE_RATE;
    const progress = time / duration;
    const tail = 1 - progress;
    const envelope =
      Math.min(1, time / attack) * (decay === "linear" ? tail : tail ** 2);
    phase += (TAU * Math.max(0, frequency + sweep * progress)) / SAMPLE_RATE;
    let tone = Math.sin(phase);
    if (wave === "triangle") tone = (2 / Math.PI) * Math.asin(tone);
    if (wave === "metal") tone *= Math.cos(phase * 1.71);
    const grit = noise ? noise * (Math.random() * 2 - 1) : 0;
    samples[offset + sample] += (tone * (1 - noise) + grit) * envelope * gain;
  }
}
