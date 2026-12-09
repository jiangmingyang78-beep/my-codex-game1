import { EVT, type GameEvent, type Systems } from "@/core";
import type { Feedback } from "./pressureEventFeedback";

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

export function describeCombatFeedback(
  e: GameEvent,
  sys: Systems,
): Feedback | null {
  const p = e.payload;
  switch (e.type) {
    case EVT.blocked:
      if (p.targetId === "hero") {
        return {
          toast: {
            kind: "gain",
            label:
              text(p.message) ||
              "Your Wrought-Iron Buckler blocked the attack!",
            key: "block:hero",
          },
          sfx: "block",
        };
      }
      return {
        toast: {
          kind: "warn",
          label:
            text(p.message) || "The shield blocked your attack. Try the flank.",
          key: "warn:blocked",
        },
        sfx: "block",
      };
    case EVT.postureBroken: {
      const multiplier = p.damageMultiplier;
      const extra =
        typeof multiplier === "number" && Number.isFinite(multiplier)
          ? Math.round((multiplier - 1) * 100)
          : 0;
      const label = "Posture broken · Dash unavailable";
      return {
        toast: {
          kind: "warn",
          label: extra > 0 ? `${label} · +${extra}% damage taken` : label,
          key: "posture:broken",
        },
        sfx: "postureBreak",
      };
    }
    case EVT.COMBAT_RIPOSTE_ARMED:
      return {
        toast: {
          kind: "gain",
          label: p.perfect ? "Perfect Riposte ready!" : "Ember Riposte ready!",
          key: "riposte:armed",
        },
        sfx: "riposte_arm",
      };
    case EVT.COMBAT_RIPOSTE_STRIKE: {
      const hits = Number(p.hitCount);
      const light = Math.round(Number(p.lightRestored) || 0);
      return hits > 0
        ? {
            toast: {
              kind: "gain",
              label:
                light > 0
                  ? `Riposte landed! Torchlight +${light}`
                  : "Riposte landed!",
              key: "riposte:strike",
            },
            sfx: "riposte_strike",
          }
        : { sfx: "riposte_strike" };
    }
    case EVT.bossStaggered: {
      const enemy = sys.data.enemies
        .get(text(p.enemyId))
        ?.name.replace(/ \([^()]+\)$/, "");
      const target = enemy ? `Guard broken: ${enemy}` : "Guard broken";
      return {
        toast: {
          kind: "gain",
          label: `${target} · Takes ×${p.damageMultiplier} damage for ${p.durationSec} s`,
          key: `guard:${text(p.id)}`,
        },
        sfx: "guard_break",
      };
    }
    case EVT.enemyPhaseChanged:
      return Number(p.phaseIndex) > 0
        ? {
            toast: {
              kind: "warn",
              label: `${sys.data.enemies.get(text(p.enemyId))?.name ?? "Guardian"} entered a new phase`,
              key: `boss:${text(p.enemyId)}:${Number(p.phaseIndex)}`,
            },
            sfx: "boss_phase",
          }
        : { sfx: "boss_phase" };
    default:
      return null;
  }
}
