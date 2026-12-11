import { reserveVoice } from "./voiceBudget";

export interface ZzfxSpec {
  wave: "sine" | "triangle" | "sawtooth" | "square" | "noise";
  frequency: number;
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  gain: number;
  slide?: number;
  pitchJump?: number;
  filterHz?: number;
  delay?: number;
}

interface Options {
  pitch?: number;
  cutoff?: number;
  gain?: number;
  pan?: number;
}

const noise = new WeakMap<AudioContext, AudioBuffer>();
function noiseBuffer(ctx: AudioContext) {
  let buffer = noise.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, 22050, 22050);
    const data = buffer.getChannelData(0);
    let bits = 13;
    for (let i = 0; i < data.length; i++) {
      bits = (Math.imul(1664525, bits) + 1013904223) >>> 0;
      data[i] = bits / 2147483648 - 1;
    }
    noise.set(ctx, buffer);
  }
  return buffer;
}

/** Schedules a bounded transient on an already-unlocked context. */
export function playSynth(
  ctx: AudioContext | undefined,
  output: AudioNode | undefined,
  key: string,
  spec: ZzfxSpec,
  options: Options = {},
): boolean {
  if (!ctx || !output) return false;
  const slot = reserveVoice(ctx, key);
  if (!slot) return false;
  const nodes: AudioNode[] = [];
  const own = <T extends AudioNode>(node: T): T => {
    nodes.push(node);
    return node;
  };
  const finish = () => {
    slot.release();
    for (const node of nodes) node.disconnect();
  };
  try {
    const t = ctx.currentTime;
    const attack = t + spec.attack;
    const decay = attack + spec.decay;
    const release = decay + spec.sustain;
    const end = release + spec.release;
    const level = spec.gain * (options.gain ?? 1);
    const amp = own(ctx.createGain());
    const envelope = amp.gain;
    envelope.setValueAtTime(0, t);
    envelope.linearRampToValueAtTime(level, attack);
    envelope.linearRampToValueAtTime(level * 0.5, decay);
    envelope.setValueAtTime(level * 0.5, release);
    envelope.linearRampToValueAtTime(0, end);
    const center = options.cutoff ?? spec.filterHz ?? 0;
    const filter = center ? own(ctx.createBiquadFilter()) : undefined;
    if (filter) {
      filter.type = spec.wave === "noise" ? "bandpass" : "lowpass";
      filter.frequency.value = center;
    }
    const variance = 0.981 + ((slot.index * 17) & 31) * 0.0012;
    const vary = (param: AudioParam, hz: number) => {
      const start = hz * variance * (options.pitch ?? 1);
      const slide = spec.slide ?? 0;
      const jump = spec.pitchJump ?? 0;
      const mid = t + (end - t) * 0.45;
      param.setValueAtTime(Math.max(20, start), t);
      if (jump) {
        param.linearRampToValueAtTime(Math.max(20, start + slide * 0.45), mid);
        param.setValueAtTime(Math.max(20, start + slide * 0.45 + jump), mid);
      }
      param.linearRampToValueAtTime(Math.max(20, start + slide + jump), end);
    };
    let source: AudioScheduledSourceNode;
    if (spec.wave === "noise") {
      const buffer = own(ctx.createBufferSource());
      buffer.buffer = noiseBuffer(ctx);
      buffer.loop = true;
      source = buffer;
      if (filter) vary(filter.frequency, center);
    } else {
      const oscillator = own(ctx.createOscillator());
      oscillator.type = spec.wave;
      vary(oscillator.frequency, spec.frequency);
      source = oscillator;
    }
    if (filter) source.connect(filter).connect(amp);
    else source.connect(amp);
    let destination = output;
    if (options.pan && ctx.createStereoPanner) {
      const pan = own(ctx.createStereoPanner());
      pan.pan.value = options.pan;
      pan.connect(output);
      destination = pan;
    }
    amp.connect(destination);
    if (spec.delay) {
      const echo = own(ctx.createGain());
      echo.gain.value = 0.24;
      const delay = own(ctx.createDelay());
      delay.delayTime.value = spec.delay;
      amp.connect(delay).connect(echo).connect(destination);
    }
    source.start(t);
    source.stop(end + (spec.delay ?? 0));
    source.onended = finish;
    return true;
  } catch {
    finish();
    return false;
  }
}
