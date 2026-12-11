import { position } from "../sim/terrain";
import type { ForestSession } from "./session";

export function stopForestWalk(session: ForestSession): boolean {
  const { state, target } = session.getSnapshot();
  if (!target) return false;
  // A route to the tile already occupied cancels without spending a step.
  session.go(position(state));
  return true;
}
