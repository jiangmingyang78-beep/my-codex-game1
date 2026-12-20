import { COMBAT_FEEL_PRESETS } from "./combatFeelPresets";

/** One per scene. Phaser UPDATE advances real time before GameScene polls input. */
export class CombatTempo {
  private remainingMs = 0;
  private cooldownMs = 0;

  triggerHitstop(durationMs: number, force = false): void {
    if (durationMs <= 0 || (!force && this.cooldownMs > 0)) return;
    // A forced shorter stop preserves the freeze but restarts its own cooldown.
    this.remainingMs = Math.max(this.remainingMs, durationMs);
    this.cooldownMs = durationMs + COMBAT_FEEL_PRESETS.hitstop.globalCooldownMs;
  }

  advance(deltaMs: number): void {
    const dt = Math.max(0, deltaMs);
    this.remainingMs = Math.max(0, this.remainingMs - dt);
    this.cooldownMs = Math.max(0, this.cooldownMs - dt);
  }

  /** Read only. The first unfrozen frame receives its whole delta. */
  consumeStepDt(dtMs: number): number {
    return this.remainingMs > 0 ? 0 : dtMs;
  }
}
