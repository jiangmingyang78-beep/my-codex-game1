import { INK_LIMITS } from "../features/ink/sim/inkAbilityConfig";
import { MAX_HP } from "./config.js";

export function survivalInkMaxHp(survival) {
  const penalty = survival?.inkHpPenalty;
  return Number.isSafeInteger(penalty) && penalty > 0
    ? Math.max(INK_LIMITS.minMaxHpFloor, MAX_HP - penalty)
    : MAX_HP;
}
