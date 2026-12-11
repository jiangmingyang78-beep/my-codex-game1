import sounds from "@/data/survivalSfx.json";
import { type ZzfxSpec, playSynth } from "./zzfxSynth";

const presets = sounds.procedural as Record<
  keyof typeof sounds.procedural,
  ZzfxSpec
>;
export type ProceduralSound = keyof typeof presets;
export const isProceduralSound = (name: string): name is ProceduralSound =>
  Object.hasOwn(presets, name);

export function playProceduralCue(
  context: AudioContext | undefined,
  output: AudioNode | undefined,
  name: ProceduralSound,
  options?: Parameters<typeof playSynth>[4],
): boolean {
  return playSynth(context, output, name, presets[name], options);
}

export const brushCutoff = (speed: number): number =>
  470 + 2450 * Math.min(1, Math.max(0, speed) / 1.9);
