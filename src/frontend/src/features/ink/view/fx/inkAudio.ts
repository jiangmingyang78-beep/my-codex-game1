import { playProceduralCue } from "@/audio/proceduralSounds";
import { getPlayerFeedback } from "@/core/playerFeedback";
import { INK_STAGES, type InkStage } from "@/features/ink/sim/inkAbilityConfig";
import { triggerGlobalWindVacuum } from "../../../../game/audio/survivalWind";
import { runningAudioContext } from "../../../../game/audio/zzfx";
import { uiStore } from "../../../../game/ui/store";
import {
  INK_CHIME_PRELUDE_SEC,
  playInkChime,
  playInkString,
} from "./inkPhysicalSynth";

const windLevel = (stage: InkStage) => (stage === 4 ? 0.08 : 0.025 * stage);

/** Procedural Web Audio soundscape on the gesture-unlocked shared context. */
export class InkAudioEngine {
  private ctx?: AudioContext;
  private windFilter?: BiquadFilterNode;
  private windGain?: GainNode;
  private windSource?: AudioBufferSourceNode;
  private output?: GainNode;
  private volume = -1;
  private lastStage: InkStage = 0;
  private vacuumUntil = 0;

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
    if (stage !== this.lastStage) {
      this.lastStage = stage;
      this.syncWind(ctx);
    }
  }

  playSealStamp(active: boolean): void {
    this.playString(active ? "seal" : "unseal");
  }

  playYinYang(): void {
    this.playString("invert");
  }

  playColorBacklash(): void {
    this.playString("unseal");
  }

  playRiftTear(): void {
    this.playString("rift");
  }

  playResonance(kind: "absorb" | "break" | "chain" | "invert", step = 1): void {
    const ctx = runningAudioContext();
    if (!ctx) return;
    const output = this.syncOutput(ctx);
    if (this.volume <= 0) return;
    if (kind === "invert") {
      playInkChime(ctx, output, 112, ctx.currentTime);
      return;
    }
    const degrees = [1, 9 / 8, 5 / 4, 3 / 2];
    const count = Math.max(1, Math.min(3, step));
    const degree = kind === "chain" && count === 3 ? 3 : count - 1;
    playProceduralCue(
      ctx,
      output,
      kind === "absorb"
        ? "inkAbsorb"
        : kind === "break"
          ? "inkBreak"
          : "inkChain",
      { pitch: degrees[degree] },
    );
  }

  playDefeat(): void {
    this.playString("defeat");
  }

  private playString(voice: Parameters<typeof playInkString>[2]): void {
    const ctx = runningAudioContext();
    if (!ctx) return;
    const output = this.syncOutput(ctx);
    if (this.volume > 0) playInkString(ctx, output, voice);
  }

  playBrushSweep(kind: "slash" | "dash" | "reshape" = "reshape"): void {
    const ctx = runningAudioContext();
    if (!ctx) return;
    const output = this.syncOutput(ctx);
    if (this.volume <= 0) return;
    playProceduralCue(ctx, output, "inkBrush", {
      cutoff: kind === "dash" ? 850 : 1750,
      gain: kind === "reshape" ? 1 : 0.8,
    });
  }

  playDecreeVacuumAndChime(stage: InkStage, reshape = false): void {
    const ctx = runningAudioContext();
    if (!ctx) return;
    this.syncStage(stage);
    const output = this.syncOutput(ctx);
    if (this.volume <= 0) return;
    const strike = ctx.currentTime + INK_CHIME_PRELUDE_SEC;
    this.vacuumUntil = strike + 0.12;
    triggerGlobalWindVacuum(INK_CHIME_PRELUDE_SEC + 0.12);
    this.syncWind(ctx);
    playInkChime(ctx, output, reshape ? 92 : 154 - stage * 9, strike);
  }

  private syncWind(ctx: AudioContext): void {
    if (!this.windFilter || !this.windGain) return;
    const now = ctx.currentTime;
    const frequency = this.windFilter.frequency;
    const gain = this.windGain.gain;
    frequency.cancelScheduledValues(now);
    gain.cancelScheduledValues(now);
    if (this.vacuumUntil > now) {
      frequency.setTargetAtTime(120, now, 0.02);
      gain.setTargetAtTime(0.003, now, 0.02);
    }
    const release = Math.max(now, this.vacuumUntil);
    frequency.setTargetAtTime(
      INK_STAGES[this.lastStage].lowpassHz,
      release,
      0.14,
    );
    gain.setTargetAtTime(windLevel(this.lastStage), release, 0.16);
  }

  private syncOutput(ctx: AudioContext): GainNode {
    if (ctx !== this.ctx) {
      this.destroy();
      this.ctx = ctx;
    }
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
    this.windSource = this.windFilter = this.windGain = this.output = undefined;
    this.lastStage = 0;
    this.vacuumUntil = 0;
  }
}
