const NOISE_RATE = 22_050;
const NOISE_SECONDS = 2;
const WIND_GAIN = 0.11;
const LOOP_EDGE_SAMPLES = 220;
const activeWinds = new Set<SurvivalWind>();

/** Briefly ducks and low-passes all active environmental wind loops for vacuum decrees. */
export function triggerGlobalWindVacuum(durationSec = 0.2): void {
  for (const wind of activeWinds) wind.duckVacuum(durationSec);
}

/** One quiet procedural wind loop on the independent Survival mixer. */
export class SurvivalWind {
  private ctx?: AudioContext;
  private filter?: BiquadFilterNode;
  private gain?: GainNode;
  private originalMix?: GainNode;
  private pineMix?: GainNode;
  private inPines = false;
  private level = 0;

  constructor(readonly pineSampleUrl?: string) {}

  duckVacuum(durationSec = 0.2): void {
    const { ctx, filter, gain } = this;
    if (!ctx || ctx.state === "closed") {
      activeWinds.delete(this);
      return;
    }
    if (!filter || !gain || ctx.state !== "running") return;
    const t = ctx.currentTime;
    filter.frequency.cancelScheduledValues(t);
    filter.frequency.setTargetAtTime(140, t, 0.025);
    filter.frequency.setTargetAtTime(620, t + durationSec, 0.14);
    gain.gain.cancelScheduledValues(t);
    gain.gain.setTargetAtTime(0.008, t, 0.02);
    gain.gain.setTargetAtTime(this.level * WIND_GAIN, t + durationSec, 0.16);
  }

  sync(
    ctx: AudioContext | undefined,
    output: AudioNode | undefined,
    level: number,
    pineForest = false,
  ): void {
    if (!ctx || !output || ctx.state !== "running") return;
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
      source.connect(filter);
      this.gain.connect(output);
      if (this.pineSampleUrl) {
        this.originalMix = ctx.createGain();
        filter.connect(this.originalMix).connect(this.gain);
        void this.loadPineSample(ctx, this.gain, this.pineSampleUrl);
      } else filter.connect(this.gain);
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
    mix: GainNode,
    url: string,
  ): Promise<void> {
    let buffer: AudioBuffer;
    try {
      const response = await fetch(url);
      if (!response.ok) return;
      buffer = await ctx.decodeAudioData(await response.arrayBuffer());
    } catch {
      // The original wind continues if this optional sample cannot be decoded.
      return;
    }
    if (ctx.state === "closed") return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    this.pineMix = ctx.createGain();
    this.pineMix.gain.value = 0;
    source.connect(this.pineMix).connect(mix);
    source.start();
  }
}
