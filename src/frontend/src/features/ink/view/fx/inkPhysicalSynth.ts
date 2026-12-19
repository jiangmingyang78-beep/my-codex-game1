export { INK_CHIME_PRELUDE_SEC } from "./inkFeedbackTiming";

const STRING_RATE = 24_000;

const strings = {
  seal: {
    hz: 392,
    endHz: 392,
    sec: 0.82,
    feedback: 0.993,
    lowpass: 0.46,
    gain: 0.22,
  },
  unseal: {
    hz: 294,
    endHz: 294,
    sec: 0.6,
    feedback: 0.989,
    lowpass: 0.53,
    gain: 0.18,
  },
  invert: {
    hz: 523.25,
    endHz: 523.25,
    sec: 0.95,
    feedback: 0.996,
    lowpass: 0.4,
    gain: 0.23,
  },
  rift: {
    hz: 490,
    endHz: 96,
    sec: 0.24,
    feedback: 0.78,
    lowpass: 0.66,
    gain: 0.44,
  },
  defeat: {
    hz: 154,
    endHz: 109,
    sec: 0.35,
    feedback: 0.91,
    lowpass: 0.56,
    gain: 0.19,
  },
} as const;
type StringVoice = keyof typeof strings;

const ratios = [1, Math.SQRT2, 2.19, 2.91, 4.07, 5.43, 7.16];
const quality = [205, 230, 270, 315, 350, 390, 425];
const weights = [4.5, 3.8, 3.0, 2.2, 1.7, 1.0, 0.7];

export function modalPartials(rootHz: number) {
  return ratios.map((ratio, i) => ({
    hz: rootHz * ratio,
    q: quality[i],
    gain: weights[i],
  }));
}

/** Subtract the phase delay of the one-pole filter from the string period. */
export function stringDelaySamples(
  sampleRate: number,
  frequency: number,
  lowpass: number,
): number {
  const angle = (2 * Math.PI * frequency) / sampleRate;
  const lag = Math.atan2(
    lowpass * Math.sin(angle),
    1 - lowpass * Math.cos(angle),
  );
  return sampleRate / frequency - lag / angle;
}

const samples = new WeakMap<BaseAudioContext, Map<StringVoice, AudioBuffer>>();
const noise = new WeakMap<BaseAudioContext, AudioBuffer>();

function inkNoise(ctx: BaseAudioContext): AudioBuffer {
  let buffer = noise.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(
      1,
      Math.ceil(ctx.sampleRate * 0.24),
      ctx.sampleRate,
    );
    const pcm = buffer.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) pcm[i] = 2 * Math.random() - 1;
    noise.set(ctx, buffer);
  }
  return buffer;
}

function stringBuffer(ctx: BaseAudioContext, voice: StringVoice): AudioBuffer {
  let cache = samples.get(ctx);
  if (!cache) {
    cache = new Map();
    samples.set(ctx, cache);
  }
  const cached = cache.get(voice);
  if (cached) return cached;

  const { hz, endHz, sec, feedback, lowpass } = strings[voice];
  const buffer = ctx.createBuffer(1, Math.ceil(STRING_RATE * sec), STRING_RATE);
  const pcm = buffer.getChannelData(0);
  const length = Math.ceil(STRING_RATE / Math.min(hz, endHz)) + 2;
  const delayLine = new Float32Array(length);
  const excitationLength = Math.ceil(STRING_RATE / hz);
  const steadyDelay = stringDelaySamples(STRING_RATE, hz, lowpass);
  let filtered = 0;
  let previousNoise = 0;
  for (let i = 0; i < pcm.length; i++) {
    const time = i / STRING_RATE;
    // The falling pitch reaches its low end within the first half of a snapped note.
    const delay =
      hz === endHz
        ? steadyDelay
        : stringDelaySamples(
            STRING_RATE,
            hz * (endHz / hz) ** Math.min(1, time / (sec * 0.5)),
            lowpass,
          );
    const read = i + length - delay;
    const index = Math.floor(read);
    const a = delayLine[index % length];
    const delayed = a + (delayLine[(index + 1) % length] - a) * (read - index);
    filtered = lowpass * filtered + (1 - lowpass) * delayed;
    let excitation = 0;
    if (i < excitationLength) {
      const white = 2 * Math.random() - 1;
      excitation = 0.65 * (white - 0.45 * previousNoise);
      previousNoise = white;
    }
    const value = excitation + feedback * filtered;
    delayLine[i % length] = value;
    pcm[i] = value * Math.min(1, i / 24, (pcm.length - i - 1) / 720);
  }
  cache.set(voice, buffer);
  return buffer;
}

export function playInkString(
  ctx: BaseAudioContext,
  output: AudioNode,
  voice: StringVoice,
): void {
  const pluck = ctx.createBufferSource();
  const gain = ctx.createGain();
  pluck.buffer = stringBuffer(ctx, voice);
  gain.gain.value = strings[voice].gain;
  pluck.connect(gain).connect(output);
  pluck.onended = () => {
    pluck.disconnect();
    gain.disconnect();
  };
  pluck.start();
}

/** A short strike drives seven bronze resonators and a slow sub-bass tail. */
export function playInkChime(
  ctx: BaseAudioContext,
  output: AudioNode,
  rootHz: number,
  at: number,
): void {
  const strike = ctx.createBufferSource();
  strike.buffer = inkNoise(ctx);
  const pulse = ctx.createGain();
  pulse.gain.setValueAtTime(1, at);
  pulse.gain.exponentialRampToValueAtTime(0.001, at + 0.014);
  strike.connect(pulse);
  const mix = ctx.createGain();
  mix.gain.setValueAtTime(1, at);
  mix.gain.setValueAtTime(1, at + 2.1);
  mix.gain.exponentialRampToValueAtTime(0.0001, at + 3.1);
  mix.connect(output);

  const filters: BiquadFilterNode[] = [];
  const modeGains: GainNode[] = [];
  for (const { hz, q, gain } of modalPartials(rootHz)) {
    const band = ctx.createBiquadFilter();
    band.type = "bandpass";
    band.frequency.value = hz;
    band.Q.value = q;
    const volume = ctx.createGain();
    volume.gain.value = gain;
    pulse.connect(band).connect(volume).connect(mix);
    filters.push(band);
    modeGains.push(volume);
  }

  const rumble = ctx.createOscillator();
  const tail = ctx.createGain();
  rumble.frequency.setValueAtTime(39, at);
  rumble.frequency.exponentialRampToValueAtTime(26, at + 0.7);
  tail.gain.setValueAtTime(0.0001, at);
  tail.gain.exponentialRampToValueAtTime(0.15, at + 0.045);
  tail.gain.exponentialRampToValueAtTime(0.0001, at + 1.75);
  rumble.connect(tail).connect(mix);
  rumble.onended = () => {
    strike.disconnect();
    pulse.disconnect();
    for (let i = 0; i < filters.length; i++) {
      filters[i].disconnect();
      modeGains[i].disconnect();
    }
    rumble.disconnect();
    tail.disconnect();
    mix.disconnect();
  };

  strike.start(at, 0, 0.014);
  rumble.start(at);
  rumble.stop(at + 3.12);
}
