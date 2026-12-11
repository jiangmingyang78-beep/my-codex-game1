import type { CombatFeelController } from "@/game/feedback/CombatFeelController";
import { COMBAT_FEEL_PRESETS } from "@/game/feedback/combatFeelPresets";
import type { InkPostFxInputs } from "../lighting/inkPostFxInputs";

/** Shared motion inputs for the ink field, line boil, paper streaks and frame mattes. */
export class InkCameraMotion {
  letterbox = 0;
  private lastX = Number.NaN;
  private lastY = 0;
  private dx = 0;
  private dy = 0;

  polarityBreak(combat: CombatFeelController): void {
    const { breakHitstopMs, breakShake } = COMBAT_FEEL_PRESETS.inkPolarity;
    combat.triggerImpact(breakHitstopMs, breakShake, 0);
  }

  advanceMatte(open: boolean, sec: number): void {
    if (sec <= 0) return;
    const target = Number(open);
    const rate = target > this.letterbox ? 10 : 22;
    this.letterbox += (target - this.letterbox) * (1 - Math.exp(-sec * rate));
    if (Math.abs(target - this.letterbox) < 0.01) this.letterbox = target;
  }

  updateHero(u: InkPostFxInputs, x: number, y: number, sec: number): number {
    const dx = Number.isFinite(this.lastX) ? x - this.lastX : 0;
    const dy = Number.isFinite(this.lastX) ? y - this.lastY : 0;
    this.lastX = x;
    this.lastY = y;
    const travel = Math.hypot(dx, dy);
    const speed = sec > 0 ? travel / sec : 0;
    if (speed > 2) {
      this.dx = dx / travel;
      this.dy = dy / travel;
    }
    u.heroVelX = this.dx;
    u.heroVelY = this.dy;
    u.heroSpeed = Math.min(1, speed / 120);
    return speed;
  }

  reset(): void {
    this.lastX = Number.NaN;
  }
}
