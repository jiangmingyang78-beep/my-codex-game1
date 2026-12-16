import { advance, canopy, checkWolfEncounter } from "./ecology";
import {
  type ForestState,
  type Plan,
  type Point,
  balance,
  landmarks,
  plans,
} from "./state";
import { distance, near, offset, passable, position } from "./terrain";
import { roomWalkable } from "./waterState";

export function step(state: ForestState, delta: Point, asDeer = false) {
  const at = position(state);
  const point = offset(at, delta);
  if (distance(at, point) !== 1) return "blocked";
  const visit = state.water.chamber.visit;
  if (visit) {
    if (!roomWalkable(visit.layer, point)) return "blocked";
    visit.at = point;
  } else {
    if (!passable(state, point, asDeer)) return "blocked";
    state.player = point;
  }
  advance(state, balance.walkMinutes, asDeer);
  if (visit !== state.water.chamber.visit || (!visit && state.player !== point))
    return "retreated";
  return asDeer ? "moved" : checkWolfEncounter(state);
}

export function canChoosePlan(state: ForestState, plan: Plan) {
  return (
    !state.night &&
    !state.water.chamber.visit &&
    (!state.worked ||
      state.plan !== plan ||
      plans[plan].cuts.some((index) => !state.cuts[index]))
  );
}

export function reportAndAdvance(
  state: ForestState,
  message: string,
  minutes: number,
) {
  state.last = message;
  advance(state, minutes);
}

export function choosePlan(state: ForestState, plan: Plan) {
  if (!near(state, landmarks.board) || !canChoosePlan(state, plan))
    return false;
  const felled = plans[plan].cuts.filter((index) => !state.cuts[index]);
  for (const index of felled) state.cuts[index] = state.day;
  state.wood += felled.length;
  state.plan = plan;
  state.worked = true;
  reportAndAdvance(
    state,
    felled.length
      ? `Felled ${felled.length} trees. Watch the wind through the opening and check the plants after dawn.`
      : canopy(state) > 0
        ? "Marked the logging plan. The standing trees will shelter the edge tonight."
        : "No trees were felled. Replant at the logging stump to restore shelter.",
    felled.length
      ? balance.loggingBaseMinutes +
          felled.length * balance.loggingMinutesPerTree
      : balance.markMinutes,
  );
  return true;
}
