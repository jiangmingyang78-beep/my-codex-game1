import { EVT, makeEvent } from "@/core/events";
import type { GameEvent, RunState } from "@/core/types";
import { getInkState } from "./inkPolarity";
import { stepInkStage } from "./inkWorldSim";

export function requestInkStageStep(
  state: RunState,
  events: GameEvent[],
): void {
  if (stepInkStage(state, events) || getInkState(state).stage !== 4) return;
  events.push(
    makeEvent(EVT.useRefused, state.hero.x, state.hero.y, {
      reason: "ink_stage_max",
      message: "Already at Ink Stage IV.",
    }),
  );
}
