import config from "@/data/forestEdge.json";
import { type ForestState, type Point, landmarks, plans } from "./state";
import { journey, passable, route } from "./terrain";
import { geography } from "./waterState";

export const eastBank = { x: 31, y: 10 };
const opening = plans.side.cuts;
export function eastOpen(state: ForestState) {
  return opening.every((i) => state.cuts[i] > 0);
}

// Dusk and the daylight observation overlay share animal-only traversal.
export function herdRoute(state: ForestState) {
  const { deerEntry, deerRefuge, deerFenceApproach } = config.wildlife;
  const { west, meadow } = geography.habitat;
  const stops = eastOpen(state)
    ? [
        deerRefuge,
        { x: 22, y: 9 },
        state.fence ? deerFenceApproach : landmarks.garden,
      ]
    : [west, meadow, west];
  return journey(state, [deerEntry, ...stops, deerEntry], true) ?? [];
}

// The projection owns only the east opening. Local dawn cannot grow its trees.
export function setEastOpening(state: ForestState, open: boolean) {
  const changed = opening.some((i) => Boolean(state.cuts[i]) !== open);
  for (const i of opening) {
    state.cuts[i] = open ? 1 : 0;
    state.saplings[i] = 0;
  }
  if (changed) {
    state.tracks = [];
    if (state.night) state.night.deer = herdRoute(state);
  }
  // Older deer slots may have been left inside a human-only expedition.
  state.water.chamber.visit = null;
  if (!passable(state, state.player, true)) {
    state.player = route(state, state.player, eastBank, true)?.[0] ?? {
      ...config.start,
    };
  }
}

export function deerPath(state: ForestState, point: Point) {
  return route(state, state.player, point, true, !passable(state, point, true));
}
