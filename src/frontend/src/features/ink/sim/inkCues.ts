import { EVT } from "@/core/events";
import { type GameplayCueTag, emitGameplayCue } from "@/core/gas/gameplayCues";
import type { GameEvent } from "@/core/types";

export const INK_CUE = {
  tier: "Cue.Ink.TierShift",
  seal: "Cue.Ink.Seal",
  rewrite: "Cue.Ink.WorldRewrite",
  flip: "Cue.Ink.PolarityFlip",
  rift: "Cue.Ink.RiftHarvest",
  backlash: "Cue.Ink.Backlash",
} as const;

const channels = {
  [INK_CUE.tier]: [EVT.inkStageChanged, [INK_CUE.tier]],
  [INK_CUE.seal]: [EVT.inkSealToggled, [INK_CUE.seal]],
  [INK_CUE.rewrite]: [EVT.inkWorldReshaped, [INK_CUE.rewrite]],
  [INK_CUE.flip]: [EVT.inkWorldReshaped, [INK_CUE.rewrite, INK_CUE.flip]],
  [INK_CUE.rift]: [EVT.inkRiftHarvested, [INK_CUE.rift]],
  [INK_CUE.backlash]: [EVT.inkBacklash, [INK_CUE.backlash]],
} as const satisfies Record<
  GameplayCueTag,
  readonly [string, readonly GameplayCueTag[]]
>;

export function inkCue(
  events: GameEvent[],
  cue: keyof typeof channels,
  x: number,
  y: number,
  payload: Record<string, unknown>,
): void {
  const [type, tags] = channels[cue];
  emitGameplayCue(events, tags, type, x, y, payload);
}
