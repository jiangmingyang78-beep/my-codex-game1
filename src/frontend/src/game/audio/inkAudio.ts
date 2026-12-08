import { getPlayerFeedback } from "@/core/playerFeedback";
import { INK_STAGES, type InkStage } from "@/systems/ink/inkAbilityConfig";
import { uiStore } from "../ui/store";
import { triggerGlobalWindVacuum } from "./survivalWind";
import { runningAudioContext } from "./zzfx";

/** Procedural Web Audio soundscape & ink SFX (zero external audio files required). */
export class InkAudioEngine {
  private windFilter?: BiquadFilterNode;
  private windGain?: GainNode;
  private windSource?: AudioBufferSourceNode;
  private output?: GainNode;
  private volume = -1;
  private lastStage: InkStage = 0;

  syncStage(stage: InkStage): void {
    const ctx = runningAudioContext();
    if (!ctx || (!this.output && stage === 0)) return;
    const output = this.syncOutput(ctx);
    if (!this.windFilter && stage > 0) {
      const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < ch.length; i++)
        ch[i] = (Math.random() * 2 - 1) * 0.25;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = INK_STAGES[stage].lowpassHz;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(output);
      src.start();
      this.windSource = src;
      this.windFilter = filter;
      this.windGain = gain;
    }
    if (this.windFilter && this.windGain && stage !== this.lastStage) {
      this.lastStage = stage;
      this.windFilter.frequency.setTargetAtTime(
        INK_STAGES[stage].lowpassHz,
        ctx.currentTime,
        0.18,
      );
      this.windGain.gain.setTargetAtTime(
        stage === 4 ? 0.08 : stage > 0 ? 0.025 * stage : 0,
        ctx.currentTime,
        0.2,
      );
    }
  }

  playInkDrop(stage: InkStage): void {
    const ctx = runningAudioContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520 - stage * 70, t);
    osc.frequency.exponentialRampToValueAtTime(160 - stage * 20, t + 0.14);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    osc.connect(gain).connect(this.syncOutput(ctx));
    osc.start(t);
    osc.stop(t + 0.18);
  }

  playBrushSweep(): void {
    const ctx = runningAudioContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const buf = ctx.createBuffer(
      1,
      Math.ceil(ctx.sampleRate * 0.24),
      ctx.sampleRate,
    );
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1600, t);
    bp.frequency.exponentialRampToValueAtTime(340, t + 0.22);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.23);
    src.connect(bp).connect(gain).connect(this.syncOutput(ctx));
    src.start(t);
  }

  playSealStamp(active: boolean): void {
    const ctx = runningAudioContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(active ? 120 : 210, t);
    osc.frequency.exponentialRampToValueAtTime(active ? 44 : 110, t + 0.16);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    osc.connect(gain).connect(this.syncOutput(ctx));
    osc.start(t);
    osc.stop(t + 0.2);
  }

  playColorBacklash(): void {
    const ctx = runningAudioContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(220, t);
    osc.frequency.exponentialRampToValueAtTime(660, t + 0.22);
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    osc.connect(gain).connect(this.syncOutput(ctx));
    osc.start(t);
    osc.stop(t + 0.26);
  }

  playRiftTear(): void {
    const ctx = runningAudioContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = this.syncOutput(ctx);
    const buf = ctx.createBuffer(
      1,
      Math.ceil(ctx.sampleRate * 0.16),
      ctx.sampleRate,
    );
    const ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(1400, t);
    hp.frequency.exponentialRampToValueAtTime(420, t + 0.14);
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.2, t);
    nGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
    noise.connect(hp).connect(nGain).connect(out);
    noise.start(t);

    const thud = ctx.createOscillator();
    const tGain = ctx.createGain();
    thud.type = "triangle";
    thud.frequency.setValueAtTime(160, t);
    thud.frequency.exponentialRampToValueAtTime(52, t + 0.18);
    tGain.gain.setValueAtTime(0.18, t);
    tGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    thud.connect(tGain).connect(out);
    thud.start(t);
    thud.stop(t + 0.21);
  }

  playDecreeVacuumAndChime(stage: InkStage): void {
    triggerGlobalWindVacuum(0.2);
    const ctx = runningAudioContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const out = this.syncOutput(ctx);
    if (this.windFilter && this.windGain) {
      this.windFilter.frequency.setTargetAtTime(120, t, 0.02);
      this.windFilter.frequency.setTargetAtTime(
        INK_STAGES[this.lastStage].lowpassHz,
        t + 0.2,
        0.14,
      );
      this.windGain.gain.setTargetAtTime(0.004, t, 0.02);
      const baseGain =
        this.lastStage === 4
          ? 0.08
          : this.lastStage > 0
            ? 0.025 * this.lastStage
            : 0;
      this.windGain.gain.setTargetAtTime(baseGain, t + 0.2, 0.16);
    }
    const chimeT = t + 0.04;
    const baseHz = 440 + stage * 22;
    for (const ratio of [1, 1.5]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(baseHz * ratio, chimeT);
      gain.gain.setValueAtTime(0.09 / ratio, chimeT);
      gain.gain.exponentialRampToValueAtTime(0.0001, chimeT + 0.62);
      osc.connect(gain).connect(out);
      osc.start(chimeT);
      osc.stop(chimeT + 0.65);
    }
  }

  private syncOutput(ctx: AudioContext): GainNode {
    const volume = uiStore.get().muted ? 0 : getPlayerFeedback().volume;
    if (!this.output) {
      this.output = ctx.createGain();
      this.output.gain.value = volume;
      this.output.connect(ctx.destination);
    } else if (volume !== this.volume) {
      this.output.gain.setTargetAtTime(volume, ctx.currentTime, 0.025);
    }
    this.volume = volume;
    return this.output;
  }

  destroy(): void {
    this.windSource?.stop();
    this.windSource?.disconnect();
    this.windFilter?.disconnect();
    this.windGain?.disconnect();
    this.output?.disconnect();
  }
}
