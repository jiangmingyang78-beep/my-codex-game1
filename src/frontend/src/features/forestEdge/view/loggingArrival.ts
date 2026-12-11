import { type ForestState, balance, landmarks } from "../sim/state";
import { route } from "../sim/terrain";

export const loggingRoute = (state: ForestState) =>
  route(state, state.player, landmarks.board, false, true);

export function makeLoggingArrival() {
  let topology = "";
  let steps: number | undefined;
  return (state: ForestState) => {
    if (state.night || state.water.chamber.visit) return null;
    // Positive cut dates all expose the same tiles. Clock ticks alone do not
    // change the path, while a new day can change the exposed shore.
    const cuts = state.cuts.reduce((shape, cut) => shape + Number(cut > 0), "");
    const key = `${state.player.x}:${state.player.y}:${state.day}:${Number(state.fence)}:${cuts}`;
    if (key !== topology) {
      topology = key;
      steps = loggingRoute(state)?.length;
    }
    return steps === undefined
      ? null
      : state.minute + steps * balance.walkMinutes;
  };
}
