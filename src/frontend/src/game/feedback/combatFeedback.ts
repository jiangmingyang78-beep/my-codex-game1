import { EVT } from "@/core/events";
import type { GameEvent } from "@/core/types";
import type { FloatingKind } from "./FloatingCombatText";
import { COMBAT_FEEL_PRESETS, type ShakeSpec } from "./combatFeelPresets";

interface CombatOutputs {
  triggerHitstop(ms: number, force?: boolean): void;
  shake(spec: ShakeSpec): void;
  flash(ms: number, color: number): void;
  spawnFloatingNumber(
    x: number,
    y: number,
    text: string,
    kind: FloatingKind,
  ): void;
}

/** Second pass, after event bursts and scenery. Look ahead across the whole output. */
export function presentCombatFeedback(
  events: readonly GameEvent[],
  out: CombatOutputs,
  heroX: number,
  heroY: number,
): void {
  const { hitstop, shake } = COMBAT_FEEL_PRESETS;
  let hasRiposteStrike = false;
  let hasBucklerRiposte = false;
  for (const ev of events) {
    if (ev.type === EVT.COMBAT_RIPOSTE_STRIKE) hasRiposteStrike = true;
    if (
      ev.type === EVT.COMBAT_RIPOSTE_ARMED &&
      ev.payload.trigger === "buckler_block"
    )
      hasBucklerRiposte = true;
    if (hasRiposteStrike && hasBucklerRiposte) break;
  }

  for (const ev of events) {
    if (
      ev.type === "element.cue.shatter" ||
      ev.type === "element.cue.polarity_shatter"
    )
      out.triggerHitstop(hitstop.heroStrikeMs);
    const px = ev.x ?? heroX;
    const py = ev.y ?? heroY;

    if (ev.type === EVT.hit && ev.payload.kind === "hurt") {
      out.shake(shake.heroHurt);
      out.triggerHitstop(hitstop.heroHurtMs);
      if (typeof ev.payload.amount === "number") {
        out.spawnFloatingNumber(
          px,
          py - 10,
          `-${Math.round(Math.abs(ev.payload.amount))}`,
          "heroHurt",
        );
      }
    } else if (ev.type === EVT.hit && ev.payload.kind !== "hurt") {
      if (!hasRiposteStrike) {
        out.shake(shake.heroStrike);
        out.triggerHitstop(hitstop.heroStrikeMs);
      }
      if (
        ev.x !== null &&
        ev.y !== null &&
        typeof ev.payload.damage === "number"
      ) {
        const isCrit = hasRiposteStrike || ev.payload.crit === true;
        out.spawnFloatingNumber(
          ev.x,
          ev.y - 8,
          String(Math.round(Math.abs(ev.payload.damage))),
          isCrit ? "crit" : "normal",
        );
      }
    } else if (ev.type === EVT.enemyDefeated) {
      out.shake(shake.kill);
      out.triggerHitstop(hitstop.killMs);
    } else if (ev.type === EVT.blocked) {
      if (!hasBucklerRiposte) {
        out.spawnFloatingNumber(px, py - 12, "Block", "block");
      }
    } else if (ev.type === EVT.campLit && ev.payload.kind === "barrel_blast") {
      out.shake(shake.blast);
    } else if (ev.type === EVT.COMBAT_RIPOSTE_ARMED) {
      if (!Array.isArray(ev.payload.elements)) out.triggerHitstop(45, true);
      out.flash(110, 0xffd43b);
      const label =
        ev.payload.trigger === "buckler_block" ? "Block" : "Get out of the way";
      out.spawnFloatingNumber(px, py - 14, label, "crit");
    } else if (ev.type === EVT.COMBAT_RIPOSTE_STRIKE) {
      const light = Math.round(Number(ev.payload.lightRestored) || 0);
      if (light > 0) {
        out.spawnFloatingNumber(px, py - 12, `+${light} Fire`, "heal");
      }
    }
  }
}
