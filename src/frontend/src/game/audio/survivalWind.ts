const NOISE_RATE = 22_050;
const NOISE_SECONDS = 2;
const WIND_GAIN = 0.11;
const LOOP_EDGE_SAMPLES = 220;

/** One quiet procedural wind loop on the independent Survival mixer. */
export class SurvivalWind {
  private gain?: GainNode;
  private level = 0;

  sync(
    ctx: AudioContext | undefined,
    output: AudioNode | undefined,
    level: number,
  ): void {
    if (
      !ctx ||
      !output ||
      ctx.state !== "running" ||
      (Math.abs(level - this.level) < 0.002 && level !== 0)
    )
      return;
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
      this.gain = ctx.createGain();
      this.gain.gain.value = 0;
      source.connect(filter).connect(this.gain).connect(output);
      source.start();
    }
    if (!this.gain || level === this.level) return;
    this.level = level;
    this.gain.gain.setTargetAtTime(level * WIND_GAIN, ctx.currentTime, 0.12);
  }
}
