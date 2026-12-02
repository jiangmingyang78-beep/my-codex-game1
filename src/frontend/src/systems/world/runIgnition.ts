import type { GameEvent, RunState, Systems } from "@/core/types";
import { runContext } from "./runContext";

export function igniteRunTile(
  state: RunState,
  sys: Systems,
  x: number,
  y: number,
  events: GameEvent[],
) {
  return runContext(state, sys).ignite(
    Math.floor(x / sys.world.tileSize),
    Math.floor(y / sys.world.tileSize),
    events,
  );
}
