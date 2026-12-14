import { simFeatures } from "@/core/features/featureRegistry";
import type { GameEvent, RunState, Systems } from "@/core/types";

export function releaseInkBursts(
  state: RunState,
  sys: Systems,
  events: GameEvent[],
): void {
  simFeatures.releaseBursts(state, sys, events);
}
