import type { ContentFlags } from "@/core/features/flags";
import { herdRoute, setEastOpening } from "@/features/forestEdge/sim/deer";
import { freshForest } from "@/features/forestEdge/sim/state";
import { mechWeapon } from "@/systems/combat/mechWeapons";
import { type Journal, progressOf } from "@/timeline/events";
import { eastHabitat, readFuture } from "./futureAdapter";

// Read a detached copy of the forest, never mutate the shard or build a
// speculative journal. Match one present.replant at either site.
export function listen(
  flags: ContentFlags,
  world: Journal,
  day: number,
  raw?: string,
) {
  if (
    !mechWeapon(flags, "woodBell") ||
    progressOf(world).activeForm.era !== "present" ||
    !world.events.some((e) => e.kind === "past.knowledge_discovered")
  )
    return null;
  const cover = eastHabitat(world, day).zones.valley.cover;
  return (["valley", "ridge"] as const).map((zone) => {
    const open = cover + (zone === "valley" ? 1 : 0) < 100;
    const terrain = raw ? readFuture(raw) : freshForest();
    setEastOpening(terrain, open);
    return { zone, open, path: herdRoute(terrain) };
  });
}
