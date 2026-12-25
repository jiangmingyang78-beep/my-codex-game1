import { gateStatus } from "./cavern";
import { type ForestState, balance } from "./state";
import { route } from "./terrain";
import { type Layer, exposed, geography } from "./waterState";

let walkingDistances: {
  key: string;
  steps: Partial<Record<Layer, number | null>>;
} | null = null;

function entranceSteps(state: ForestState, gate: Layer) {
  // Use the player-terrain inputs of passable(), not the clock or access status.
  const { player, fence, day } = state;
  let cuts = "";
  for (const cut of state.cuts) cuts += cut > 0 ? "1" : "0";
  const key = `${player.x},${player.y}:${Number(fence)}:${cuts}:${Number(exposed(day, "north"))}${Number(exposed(day, "south"))}`;
  if (walkingDistances?.key !== key) walkingDistances = { key, steps: {} };
  const { steps } = walkingDistances;
  if (steps[gate] === undefined) {
    steps[gate] =
      route(state, player, geography.chamber[gate].bank)?.length ?? null;
  }
  return steps[gate];
}

export function entranceForecast(state: ForestState, gate: Layer) {
  const steps = entranceSteps(state, gate);
  if (steps === null) return null;
  const { walkMinutes, dawn, dusk, dayEnd } = balance;
  let day = state.day;
  let minute = state.minute + steps * walkMinutes;
  const crossesDawn = steps > 0 && minute >= dayEnd;
  if (crossesDawn) {
    // The step that crosses midnight lands at dawn; discard its overshoot.
    const toDawn = Math.ceil((dayEnd - state.minute) / walkMinutes);
    const afterDawn = steps - toDawn;
    const stepsPerDay = Math.ceil((dayEnd - dawn) / walkMinutes);
    day += 1 + Math.floor(afterDawn / stepsPerDay);
    minute = dawn + (afterDawn % stepsPerDay) * walkMinutes;
  }
  const night = !!state.night || crossesDawn || (steps > 0 && minute >= dusk);
  return { day, minute, night, reason: gateStatus(state, gate, day) };
}
