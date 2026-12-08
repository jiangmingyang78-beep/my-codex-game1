import { EVT, type GameEvent, type Systems } from "@/core";
import type { JuiceBus } from "../feedback/juiceBus";
import { toast } from "../ui/toastBridge";
import { describeCombatFeedback } from "./combatEventFeedback";
import { describeInkFeedback } from "./inkEventFeedback";
import { describeInteractionFeedback } from "./interactionEventFeedback";
import {
  type Feedback,
  type FeedbackToast,
  describePressureFeedback,
} from "./pressureEventFeedback";

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function describe(e: GameEvent, sys: Systems): Feedback | null {
  const p = e.payload;
  switch (e.type) {
    case EVT.sealCollected:
      return {
        toast: {
          kind: "gain",
          label: `Ember Seals collected: ${Number(p.count)}/2`,
          key: "quest:seal",
        },
        sfx: "craft",
      };
    case EVT.regionEntered: {
      const regionId = text(p.regionId);
      const ambience = sys.data.lore.regionToasts[regionId];
      return {
        toast: {
          kind: "info",
          label: [`Entered: ${text(p.name)}`, ambience]
            .filter(Boolean)
            .join(" · "),
          key: `region:${regionId}`,
        },
      };
    }
    case EVT.dusk:
      return {
        toast: {
          kind: "warn",
          label: "Night is falling. Stay near firelight.",
          key: "clock:dusk",
        },
        sfx: "nightfall",
      };
    case EVT.dawn:
      return {
        toast: {
          kind: "gain",
          label: "Dawn. Branches and berries are growing again.",
          key: "clock:dawn",
        },
      };
    case EVT.notice: {
      const msg = text(p.message);
      if (!msg) return null;
      if (p.tone === "warn") return { toast: { kind: "warn", label: msg } };
      if ("objectId" in p) {
        return {
          toast: {
            kind: "info",
            label: msg,
            key: `notice:${text(p.objectId)}`,
          },
        };
      }
      return { toast: { kind: "gain", label: msg } };
    }
    case EVT.hit:
      return p.kind ? { sfx: "hit" } : null;
    default:
      return null;
  }
}

function emitToast(t: FeedbackToast): void {
  if (t.kind === "loot") {
    toast.loot(t.itemId, t.label, t.delta);
  } else if (t.kind === "warn") {
    toast.warn(t.label, t.key ?? null);
  } else if (t.kind === "info") {
    toast.info(t.label, t.key ?? null);
  } else {
    toast.gain(t.label, t.key ?? null);
  }
}

/** Distribute rule events as two-channel light hints and program-based sound effects. */
export function presentEvents(
  events: readonly GameEvent[],
  sys: Systems,
  juice: JuiceBus,
): void {
  let played = false;
  const guardBreaks: GameEvent[] = [];
  for (const e of events) {
    const fb =
      describeInkFeedback(e) ??
      describePressureFeedback(e, sys) ??
      describeCombatFeedback(e, sys) ??
      describeInteractionFeedback(e, sys) ??
      describe(e, sys);
    if (!fb) continue;
    if (fb.toast) emitToast(fb.toast);
    if (fb.sfx && !(played && fb.sfx === "hit")) {
      if (fb.sfx === "guard_break") guardBreaks.push(e);
      else juice.playEventSound(fb.sfx, e);
      played = played || fb.sfx === "hit";
    }
  }
  // A guard break takes precedence over the weaker parry impact from the same tick.
  for (const event of guardBreaks) juice.playEventSound("guard_break", event);
}
