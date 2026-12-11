import type { ForestState, Point } from "./state";
import { exposed, geography, shores } from "./waterState";

export function floodedShoalNotice(state: ForestState, point: Point) {
  if (state.water.chamber.visit || point.x < 33) return undefined;
  const side = shores.find((id) => geography.shore[id].bed.y === point.y);
  if (!side || exposed(state.day, side)) return undefined;
  for (let days = 1; days <= geography.cycle.length; days++) {
    if (exposed(state.day + days, side))
      return `${geography.shore[side].name} is submerged. Stay on the bank; stepping stones reopen on Day ${state.day + days}.`;
  }
}
