import { runningAudioMix } from "@/audio/audioRuntime";
const NOISE_RATE = 22_050;
const NOISE_SECONDS = 2;
const WIND_GAIN = 0.11;
const SURVIVAL_TRIM = 0.82;
const LOOP_EDGE_SAMPLES = 220;
const activeWinds = new Set<SurvivalWind>();

/** Briefly ducks and low-passes all active environmental wind loops for vacuum decrees. */
export function triggerGlobalWindVacuum(durationSec = 0.2): void {
  for (const wind of activeWinds) {
    try {
      wind.duckVacuum(durationSec);
    } catch {
      activeWinds.delete(wind);
    }
  }
}

/** One quiet procedural wind loop on the shared ambience bus. */
export class SurvivalWind {
  private ctx?: AudioContext;
  private filter?: BiquadFilterNode;
  private pineFilter?: BiquadFilterNode;
  private gain?: GainNode;
  private vacuum?: GainNode;
  private originalMix?: GainNode;
  private pineMix?: GainNode;
  private inPines = false;
  private level = 0;

  constructor(readonly pineSampleUrl?: string) {}

  duckVacuum(durationSec = 0.2): void {
    const { ctx, filter, vacuum } = this;
    if (!ctx || ctx.state === "closed") {
      activeWinds.delete(this);
      return;
    }
    if (!filter || !vacuum || ctx.state !== "running") return;
    const t = ctx.currentTime;
    filter.frequency.cancelScheduledValues(t);
    filter.frequency.setTargetAtTime(140, t, 0.025);
    filter.frequency.setTargetAtTime(620, t + durationSec, 0.14);
    if (this.pineFilter) {
      const hz = this.pineFilter.frequency;
      hz.cancelScheduledValues(t);
      hz.setTargetAtTime(140, t, 0.025);
      hz.setTargetAtTime(ctx.sampleRate / 2, t + durationSec, 0.14);
    }
    vacuum.gain.cancelScheduledValues(t);
    vacuum.gain.setTargetAtTime(0.075, t, 0.02);
    vacuum.gain.setTargetAtTime(1, t + durationSec, 0.16);
  }

  sync(
    ctx: AudioContext | undefined,
    output: AudioNode | undefined,
    level: number,
    pineForest = false,
  ): void {
    if (!ctx || !output || ctx.state !== "running") return;
    const mix = runningAudioMix();
    if (this.ctx && this.ctx !== ctx) {
      activeWinds.delete(this);
      this.gain = this.pineMix = this.originalMix = this.vacuum = undefined;
      this.filter = this.pineFilter = undefined;
      this.level = 0;
      this.inPines = false;
    }
    try {
      this.update(
        ctx,
        mix?.context === ctx ? mix.ambienceGain : output,
        level,
        pineForest,
      );
    } catch {
      activeWinds.delete(this);
    }
  }

  private update(
    ctx: AudioContext,
    output: AudioNode,
    level: number,
    pineForest: boolean,
  ): void {
    if (!this.gain && level > 0) {
      const buffer = ctx.createBuffer(
        1,
        NOISE_RATE * NOISE_SECONDS,
        NOISE_RATE,
      );
      const samples = buffer.getChannelData(0);
      let previous = 0;
      for (let i = 0; i < samples.length; i++) {
        previous = previous * 0.96 + (Math.random() * 2 - 1) * 0.18;
        samples[i] =
          previous *
          Math.min(
            1,
            i / LOOP_EDGE_SAMPLES,
            (samples.length - 1 - i) / LOOP_EDGE_SAMPLES,
          );
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 620;
      this.ctx = ctx;
      this.filter = filter;
      activeWinds.add(this);
      this.gain = ctx.createGain();
      this.gain.gain.value = 0;
      this.vacuum = ctx.createGain();
      source.connect(filter);
      // Shelter controls the wind envelope. Apply the Survival trim separately
      // because the ambience bus bypasses the Survival SFX submix.
      const trim = ctx.createGain();
      trim.gain.value = SURVIVAL_TRIM;
      this.vacuum.connect(this.gain).connect(trim).connect(output);
      if (this.pineSampleUrl) {
        this.originalMix = ctx.createGain();
        filter.connect(this.originalMix).connect(this.vacuum);
        this.pineFilter = ctx.createBiquadFilter();
        this.pineFilter.type = "lowpass";
        this.pineFilter.frequency.value = ctx.sampleRate / 2;
        this.pineFilter.connect(this.vacuum);
        void this.loadPineSample(ctx, this.pineFilter, this.pineSampleUrl);
      } else filter.connect(this.vacuum);
      source.start();
    }
    const usePines = pineForest && this.pineMix !== undefined;
    if (usePines !== this.inPines && this.pineMix && this.originalMix) {
      this.inPines = usePines;
      this.pineMix.gain.setTargetAtTime(
        Number(usePines),
        ctx.currentTime,
        0.18,
      );
      this.originalMix.gain.setTargetAtTime(
        Number(!usePines),
        ctx.currentTime,
        0.18,
      );
    }
    if (!this.gain || level === this.level) return;
    if (Math.abs(level - this.level) < 0.002 && level !== 0) return;
    this.level = level;
    this.gain.gain.setTargetAtTime(level * WIND_GAIN, ctx.currentTime, 0.12);
  }

  private async loadPineSample(
    ctx: AudioContext,
    mix: AudioNode,
    url: string,
  ): Promise<void> {
    try {
      const response = await fetch(url);
      if (!response.ok) return;
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      if (ctx.state === "closed" || this.ctx !== ctx) return;
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      this.pineMix = ctx.createGain();
      this.pineMix.gain.value = 0;
      source.connect(this.pineMix).connect(mix);
      source.start();
    } catch {
      // The procedural loop remains available if the optional clip fails.
      if (this.ctx === ctx) this.pineMix = undefined;
    }
  }
}
