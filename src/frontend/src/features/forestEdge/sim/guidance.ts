import { gateStatus } from "./cavern";
import { type ForestState, balance } from "./state";
import { route } from "./terrain";
import { type Layer, geography } from "./waterState";

export function entranceForecast(state: ForestState, gate: Layer) {
  const path = route(state, state.player, geography.chamber[gate].bank);
  if (!path) return null;
  let { day, minute } = state;
  let night = !!state.night;
  for (const _step of path) {
    minute += balance.walkMinutes;
    night ||= minute >= balance.dusk;
    if (minute >= balance.dayEnd) {
      day++;
      minute = balance.dawn;
    }
  }
  return { day, minute, night, reason: gateStatus(state, gate, day) };
}
