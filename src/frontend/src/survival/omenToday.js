import { climateForDay } from "../core/cyclePressureSystem.ts";
import {
  STARTER_BERRIES,
  insideStarterCamp,
} from "../systems/survival/survivalBiomes.ts";
import { SIZE } from "./config.js";

// Follow real walking rules, including closed gates. Never stream distant chunks
// or promise a crop based only on the initial seed.
function berryTrail(run) {
  const start = {
    x: Math.floor(run.player.x / SIZE),
    y: Math.floor(run.player.y / SIZE),
  };
  if (!insideStarterCamp(start.x, start.y)) return { status: "away" };
  const berries = STARTER_BERRIES.filter(
    ({ x, y }) => run.wildPlantAt(x, y) === "berry",
  );
  if (!berries.length) return { status: "done" };
  const queue = [start];
  const visited = new Set();
  for (const { x, y } of queue) {
    const key = `${x},${y}`;
    if (visited.has(key) || !insideStarterCamp(x, y)) continue;
    visited.add(key);
    if (
      !run.containsTile(x, y) ||
      !run.clearAt((x + 0.5) * SIZE, (y + 0.5) * SIZE, 4)
    )
      continue;
    if (berries.some((b) => b.x === x && b.y === y))
      return { status: "ready", x, y };
    queue.push(
      { x: x + 1, y },
      { x: x - 1, y },
      { x, y: y + 1 },
      { x, y: y - 1 },
    );
  }
  return { status: "blocked" };
}

export function todaysOmen(run) {
  const { age, omens } = run.survival;
  const day = Math.floor(age / run.DAY_SECONDS) + 1;
  const { weatherId, clearUntilSec } = run.weatherState;
  return {
    day,
    hazard: climateForDay(day + 1).hazard,
    weatherId,
    clearing: weatherId === "clear" && age < clearUntilSec,
    trail: berryTrail(run),
    active:
      omens?.day === day
        ? Object.keys(omens.daily).filter((id) => omens.daily[id].active)
        : [],
  };
}
