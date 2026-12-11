import { type ForestState, type Track, balance } from "./state";

const patrolSpecies = ["wolf", "deer"] as const;

export function wildlife(state: ForestState) {
  const night = state.night;
  if (!night) return [];
  const progress = (state.minute - balance.dusk) / balance.patrolMinutes;
  const animals: Track[] = [];
  for (const kind of patrolSpecies) {
    const path = night[kind];
    const position =
      path[
        Math.min(
          path.length - 1,
          Math.max(0, Math.floor(progress * path.length)),
        )
      ];
    if (!position) continue;
    const point = kind === "wolf" ? (night.pursuit ?? position) : position;
    animals.push({ ...point, kind });
  }
  return animals;
}
