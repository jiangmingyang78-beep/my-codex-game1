import { EVT, makeEvent } from "@/core/events";
import type { GameEvent, RunState, Systems } from "@/core/types";
import { grantEliteBoonBuff } from "../buffs";
import { isEternalRun } from "../eternal/eternalRuntime";
import {
  createEmberBoonState,
  queueBoonOffer,
  selectEmberBoon,
} from "./emberBoons";

export function rewardAdventureBoon(
  state: RunState,
  sys: Systems,
  events: GameEvent[],
  peakCleared: boolean,
  elite: boolean,
): void {
  if (isEternalRun(state) || (!peakCleared && !elite)) return;
  if (elite) grantEliteBoonBuff(state, sys);
  state.emberBoons ??= createEmberBoonState(state.seed);
  const offer = queueBoonOffer(
    state.emberBoons,
    sys.data.emberBoons,
    peakCleared ? "peak" : "elite",
  );
  events.push(
    makeEvent(EVT.boonOffered, state.hero.x, state.hero.y, {
      source: offer.source,
      ids: offer.ids,
    }),
    makeEvent(EVT.saveDue, null, null, { reason: "boon_offer" }),
  );
}

export function chooseAdventureBoon(
  state: RunState,
  sys: Systems,
  id: string,
): GameEvent[] {
  const progress = state.emberBoons;
  const boon = sys.data.emberBoons.get(id);
  if (
    state.status !== "playing" ||
    !progress ||
    !boon ||
    !selectEmberBoon(progress, id)
  )
    return [];
  return [
    makeEvent(EVT.boonSelected, state.hero.x, state.hero.y, {
      id,
      name: boon.name,
      rank: progress.ranks[id],
    }),
    makeEvent(EVT.saveDue, null, null, { reason: "boon_selected" }),
  ];
}
