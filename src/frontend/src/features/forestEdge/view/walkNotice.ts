import type { ForestState, Point } from "../sim/state";
import { exposed, geography, shores } from "../sim/waterState";

export function floodedCrossingNotice(state: ForestState, target: Point) {
  if (state.water.chamber.visit) return null;
  return shores.some((side) => {
    const { bank, bed } = geography.shore[side];
    return (
      target.x > bank.x &&
      target.x <= bed.x &&
      target.y === bed.y &&
      !exposed(state.day, side)
    );
  })
    ? "Water covers the stepping stones. Cross at low water."
    : null;
}
