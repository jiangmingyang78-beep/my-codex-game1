import type {
  GameEvent,
  RunState,
  StepInputState,
  Systems,
} from "@/core/types";
import { updateEnemies } from "../EnemyManager";
import { consumeDashStart, dashStartPosition } from "../movement";
import { heroAttack } from "./heroAttack";
import { releaseInkBursts } from "./inkBurst";
import { collectGroundLoot } from "./loot";
import { tickRiposte, tryArmRiposteOnDash } from "./riposte";

/**
 * One combat step: hero attack, enemy telegraph/attack state machines, projectiles and
 * walk-over loot pickup. Order matters: the hero strikes before enemies act.
 */
export function stepCombat(
  state: RunState,
  sys: Systems,
  input: Partial<Pick<StepInputState, "attackPressed">>,
  sec: number,
  events: GameEvent[],
): void {
  tickRiposte(state, sec, sys, events);
  if (consumeDashStart(state))
    tryArmRiposteOnDash(state, sys, events, dashStartPosition(state));
  if (input.attackPressed === true) heroAttack(state, sys, events);
  updateEnemies(state, sys, sec, events);
  releaseInkBursts(state, sys, events);
  collectGroundLoot(state, sys, events);
}
