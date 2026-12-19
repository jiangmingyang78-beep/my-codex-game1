import { runningAudioMix, withSoundEffect } from "@/audio/audioRuntime";
import { brushCutoff, playProceduralCue } from "@/audio/proceduralSounds";
import type { InkGesture } from "@/core/inkGestureCommand";
import { INK_STAGES, type InkStage } from "@/features/ink/sim/inkAbilityConfig";
import { triggerGlobalWindVacuum } from "../../../../game/audio/survivalWind";
import {
  INK_CHIME_PRELUDE_SEC,
  playInkChime,
  playInkString,
} from "./inkPhysicalSynth";

export function playInkBrush(speed: number): void {
  withSoundEffect((context, output) =>
    playProceduralCue(context, output, "inkBrush", {
      cutoff: brushCutoff(speed),
    }),
  );
}

const windLevel = (stage: InkStage) => (stage === 4 ? 0.08 : 0.025 * stage);

/** Procedural Web Audio soundscape on the gesture-unlocked shared context. */
export class InkAudioEngine {
  private ctx?: AudioContext;
  private windFilter?: BiquadFilterNode;
  private windGain?: GainNode;
  private windSource?: AudioBufferSourceNode;
  private lastStage: InkStage = 0;
  private vacuumUntil = 0;

  syncStage(stage: InkStage): void {
    const mix = runningAudioMix();
    if (!mix || (!this.windSource && stage === 0)) return;
    try {
      if (this.ctx !== mix.context) {
        this.destroy();
        this.ctx = mix.context;
      }
      this.updateStage(stage, mix.context, mix.ambienceGain);
    } catch {
      this.destroy();
    }
  }

  private updateStage(
    stage: InkStage,
    ctx: AudioContext,
    output: GainNode,
  ): void {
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
    withSoundEffect((ctx, output) => {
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
    });
  }

  playDefeat(): void {
    this.playString("defeat");
  }

  private playString(voice: Parameters<typeof playInkString>[2]): void {
    withSoundEffect((ctx, output) => {
      playInkString(ctx, output, voice);
    });
  }

  playBrushSweep(kind: "slash" | "dash" | "reshape" = "reshape"): void {
    withSoundEffect((ctx, output) => {
      playProceduralCue(ctx, output, "inkBrush", {
        cutoff: kind === "dash" ? 850 : 1750,
        gain: kind === "reshape" ? 1 : 0.8,
      });
    });
  }

  playGesture(gesture: InkGesture): void {
    if (gesture === "slash") this.playBrushSweep("slash");
    else if (gesture === "seal") this.playSealStamp(true);
  }

  playRewrite(stage: InkStage, flip: boolean): void {
    if (flip) this.playYinYang();
    else this.playBrushSweep();
    this.playDecreeVacuumAndChime(stage, true);
  }

  playDecreeVacuumAndChime(stage: InkStage, reshape = false): void {
    this.syncStage(stage);
    withSoundEffect((ctx, output) => {
      const strike = ctx.currentTime + INK_CHIME_PRELUDE_SEC;
      this.vacuumUntil = strike + 0.12;
      triggerGlobalWindVacuum(INK_CHIME_PRELUDE_SEC + 0.12);
      this.syncWind(ctx);
      playInkChime(ctx, output, reshape ? 92 : 154 - stage * 9, strike);
    });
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

  destroy(): void {
    try {
      this.windSource?.stop();
      this.windSource?.disconnect();
      this.windFilter?.disconnect();
      this.windGain?.disconnect();
    } catch {
      return;
    } finally {
      this.windSource = this.windFilter = this.windGain = this.ctx = undefined;
      this.lastStage = 0;
      this.vacuumUntil = 0;
    }
  }
}
