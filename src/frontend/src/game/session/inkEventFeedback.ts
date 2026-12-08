import { EVT, type GameEvent } from "@/core";
import type { Feedback } from "./pressureEventFeedback";

export function describeInkFeedback(event: GameEvent): Feedback | null {
  const p = event.payload;
  switch (event.type) {
    case EVT.inkStageChanged:
      return {
        toast: {
          kind: p.revert ? "info" : "warn",
          label: p.revert
            ? "Color restored · Natural realm"
            : `Ink Stage ${Number(p.stage)} · ${typeof p.name === "string" ? p.name : ""}`,
          key: "ink:stage",
        },
      };
    case EVT.inkSealToggled:
      return {
        toast: {
          kind: p.active ? "gain" : "info",
          label: p.active ? "Cinnabar Seal stamped" : "Cinnabar Seal lifted",
          key: "ink:seal",
        },
      };
    case EVT.inkWorldReshaped:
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
