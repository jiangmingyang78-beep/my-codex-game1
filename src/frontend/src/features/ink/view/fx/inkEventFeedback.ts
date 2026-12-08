import type { GameEvent } from "@/core/types";
import type { Feedback } from "../../../../game/session/pressureEventFeedback";
import { INK_CUE } from "../../sim/inkCues";

export function describeInkFeedback(
  cue: string,
  event: GameEvent,
): Feedback | null {
  const p = event.payload;
  switch (cue) {
    case INK_CUE.tier:
      return {
        toast: {
          kind: p.revert ? "info" : "warn",
          label: p.revert
            ? "Color restored · Natural realm"
            : `Ink Stage ${Number(p.stage)} · ${typeof p.name === "string" ? p.name : ""}`,
          key: "ink:stage",
        },
      };
    case INK_CUE.seal:
      return {
        toast: {
          kind: p.active ? "gain" : "info",
          label: p.active ? "Cinnabar Seal stamped" : "Cinnabar Seal lifted",
          key: "ink:seal",
        },
      };
    case INK_CUE.rewrite:
      return {
        toast: {
          kind: "gain",
          label: `Reshaped ${Number(p.modifiedCells)} tiles${p.inverted ? " (Yin-Yang)" : ""}${p.phaseFlipped ? " · Sky Flipped" : ""}`,
          key: "ink:reshape",
        },
      };
    default:
      return null;
  }
}
