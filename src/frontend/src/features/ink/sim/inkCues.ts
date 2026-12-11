import { EVT } from "@/core/events";
import { type GameplayCueTag, emitGameplayCue } from "@/core/gas/gameplayCues";
import type { GameEvent } from "@/core/types";
import { INK_GESTURE_CUE } from "@/core/vfxBridge";

export const INK_CUE = {
  gesture: INK_GESTURE_CUE,
  tier: "Cue.Ink.TierShift",
  seal: "Cue.Ink.Seal",
  rewrite: "Cue.Ink.WorldRewrite",
  flip: "Cue.Ink.PolarityFlip",
  rift: "Cue.Ink.RiftHarvest",
  backlash: "Cue.Ink.Backlash",
  absorb: "ink.cue.absorb",
  polarityBreak: "ink.cue.polarity_break",
  triChain: "ink.cue.tri_chain",
  perfectInvert: "ink.cue.perfect_invert",
} as const;

const channels = {
  [INK_CUE.gesture]: [INK_CUE.gesture, [INK_CUE.gesture]],
  [INK_CUE.tier]: [EVT.inkStageChanged, [INK_CUE.tier]],
  [INK_CUE.seal]: [EVT.inkSealToggled, [INK_CUE.seal]],
  [INK_CUE.rewrite]: [EVT.inkWorldReshaped, [INK_CUE.rewrite]],
  [INK_CUE.flip]: [EVT.inkWorldReshaped, [INK_CUE.rewrite, INK_CUE.flip]],
  [INK_CUE.rift]: [EVT.inkRiftHarvested, [INK_CUE.rift]],
  [INK_CUE.backlash]: [EVT.inkBacklash, [INK_CUE.backlash]],
  [INK_CUE.absorb]: [INK_CUE.absorb, [INK_CUE.absorb]],
  [INK_CUE.polarityBreak]: [INK_CUE.polarityBreak, [INK_CUE.polarityBreak]],
  [INK_CUE.triChain]: [INK_CUE.triChain, [INK_CUE.triChain]],
  [INK_CUE.perfectInvert]: [INK_CUE.perfectInvert, [INK_CUE.perfectInvert]],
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
