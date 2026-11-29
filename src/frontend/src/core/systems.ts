import { adventureWorldForSeed, getWorld } from "@/systems/world/worldGen";
import { loadGameData } from "./gameData";
import type { Systems } from "./types";

/** Builds the immutable rule context: JSON data plus the generated world. */
export function createSystems(data = loadGameData()): Systems {
  return { data, world: getWorld(data) };
}

let cached: Systems | null = null;
/** Shared memoized rule context. */
export function getSystems(): Systems {
  if (!cached) cached = createSystems();
  return cached;
}

/** Title and legacy saves use the base map. Current runs resolve one deterministic overlay. */
export function systemsForArena(
  sys: Systems,
  seed: number | undefined,
): Systems {
  const world = adventureWorldForSeed(sys.world, sys.data, seed);
  return world === sys.world ? sys : { ...sys, world };
}
