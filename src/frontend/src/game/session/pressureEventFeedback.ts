import { EVT, type GameEvent, type Systems, itemName } from "@/core";
import type { SfxName } from "../audio/sfx";

export type FeedbackToast =
  | { kind: "loot"; itemId: string; label: string; delta: number }
  | { kind: "warn"; label: string; key?: string }
  | { kind: "info"; label: string; key?: string }
  | { kind: "gain"; label: string; key?: string };

export interface Feedback {
  toast?: FeedbackToast;
  sfx?: SfxName;
}

function text(raw: unknown): string {
  return typeof raw === "string" ? raw : "";
}

export function describePressureFeedback(
  e: GameEvent,
  sys: Systems,
): Feedback | null {
  const p = e.payload;
  switch (e.type) {
    case EVT.survivalStress:
      return p.cue === "sanityWhisper" ? { sfx: p.cue } : null;
    case EVT.pressureWarning:
    case EVT.pressureArrived:
      return {
        toast: {
          kind: "warn",
          label: text(p.message),
          key: `pressure:${text(p.message)}`,
        },
        sfx:
          p.cue === "raidWind" ||
          p.cue === "coldWarning" ||
          p.cue === "stormWarning"
            ? p.cue
            : undefined,
      };
    case EVT.tensionPhase:
      if (p.phase === "build")
        return {
          toast: {
            kind: "warn",
            label: "Shadows are gathering beyond the firelight.",
            key: "tension:build",
          },
          sfx: "raidWind",
        };
      if (p.phase === "peak")
        return {
          toast: {
            kind: "warn",
            label: "Ambush! Defeat the attackers to recover their cache.",
            key: "tension:peak",
          },
          sfx: "raidClose",
        };
      if (p.phase === "relief")
        return {
          toast: {
            kind: "info",
            label: "Ambush ended. No cache earned.",
            key: "tension:relief",
          },
        };
      return null;
    case EVT.tensionReward: {
      if (!Array.isArray(p.items)) return null;
      const loot = p.items
        .map(
          ({ itemId, count }: { itemId: string; count: number }) =>
            `${itemName(sys.data, itemId)} ×${count}`,
        )
        .join(" · ");
      return {
        toast: {
          kind: "gain",
          label: `Ambush broken · ${loot}`,
          key: "tension:reward",
        },
        sfx: "campChord",
      };
    }
    case EVT.boonSelected:
      return {
        toast: {
          kind: "gain",
          label: `${text(p.name)} · Rank ${Number(p.rank)}`,
          key: `boon:${text(p.id)}`,
        },
        sfx: "campChord",
      };
    case EVT.arenaBlast:
      return { sfx: "torchFlare" };
    case EVT.torchStance:
      return p.stance === "flare" ? { sfx: "torchFlare" } : null;
    default:
      return null;
  }
}
