import {
  isAudioMuted,
  setAudioMuted,
  subscribeAudioMute,
  withSoundEffect,
} from "@/audio/audioRuntime";
export { bindAudioUnlock } from "@/audio/audioRuntime";
import {
  type ProceduralSound,
  isProceduralSound,
  playProceduralCue,
} from "@/audio/proceduralSounds";
import { uiStore } from "../ui/store";
import { type LegacySfxName, playLegacySfx } from "./legacySfx";
import { type ZzfxName, isZzfxName, playZzfx } from "./zzfx";

export type SfxName = LegacySfxName | "hit" | ZzfxName | ProceduralSound;

export function syncMuteState(): void {
  uiStore.set({ muted: isAudioMuted() });
}

const unsubscribeMute = subscribeAudioMute(syncMuteState);
if (import.meta.hot) import.meta.hot.dispose(unsubscribeMute);

export function toggleMuted(): void {
  setAudioMuted(!isAudioMuted());
}

export function playSfx(name: SfxName, pitchIndex = 0): void {
  withSoundEffect((ctx, output) =>
    playContextSfx(ctx, output, name, pitchIndex),
  );
}

export function playProceduralSfx(
  name: ProceduralSound,
  options?: Parameters<typeof playProceduralCue>[3],
): void {
  withSoundEffect((ctx, output) =>
    playProceduralCue(ctx, output, name, options),
  );
}

export function playContextSfx(
  ctx: AudioContext,
  output: AudioNode,
  name: SfxName,
  pitchIndex = 0,
) {
  if (ctx.state !== "running") return;
  if (isProceduralSound(name) || name === "hit") {
    playProceduralCue(ctx, output, name === "hit" ? "materialFlesh" : name);
    return;
  }
  if (isZzfxName(name)) {
    playZzfx(ctx, output, name, pitchIndex);
    return;
  }
  playLegacySfx(ctx, output, name);
}
