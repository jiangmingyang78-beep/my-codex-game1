import { damageHero } from "@/systems/survival";
import type { GameEvent, RunState, StepInputState, Systems } from "../types";
import { simFeatures } from "./featureRegistry";

/** Normalize the original inkAction edge at the v1 input boundary. */
export function dispatchFeatureInput(
  state: RunState,
  sys: Systems,
  input: Partial<StepInputState>,
  events: GameEvent[],
): void {
  const { inkAction, featureAction } = input;
  if (!inkAction && !featureAction) return;
  const damage = (amount: number, cause: string) =>
    damageHero(state, sys, amount, events, cause);
  if (inkAction)
    simFeatures.command(
      state,
      sys,
      { id: "ink", action: inkAction },
      events,
      damage,
    );
  if (featureAction)
    simFeatures.command(state, sys, featureAction, events, damage);
}
