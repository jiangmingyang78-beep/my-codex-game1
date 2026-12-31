import type { ChronicleDraft, WorldFacts } from "../../../shared/contracts";
import type { PastCommand, PastSim, PastState } from "./types";

export const noFacts: WorldFacts = {
  runs: 0,
  knowledge: [],
  relics: [],
  names: [],
  canal: null,
  mill: null,
  grove: null,
  hearth: null,
  structures: [],
  sitesRead: [],
  longColdsPassed: 0,
};

export const STEP = 1 / 30;

/** Moves away from nearby enemies and hostile shots, drifting back to the middle. */
export function flee(state: PastState): PastCommand {
  const { hero } = state;
  let x = (1536 - hero.x) / 2000;
  let y = (1536 - hero.y) / 2000;
  const threats = [...state.enemies, ...state.shots.filter((s) => s.kind === "enemy")];
  for (const threat of threats) {
    const dx = hero.x - threat.x;
    const dy = hero.y - threat.y;
    const d2 = dx * dx + dy * dy;
    if (d2 > 150 * 150 || d2 === 0) continue;
    // A push away plus a sideways part, so the bot circles instead of running into a corner.
    x += (dx - dy * 0.6) * (60 / d2);
    y += (dy + dx * 0.6) * (60 / d2);
  }
  const length = Math.hypot(x, y) || 1;
  return { type: "move", x: x / length, y: y / length };
}

export type Run = { state: PastState; drafts: ChronicleDraft[] };

export function play(
  sim: PastSim,
  state: PastState,
  seconds: number,
  policy: (state: PastState) => PastCommand | null = flee,
): Run {
  const drafts: ChronicleDraft[] = [];
  const end = state.time + seconds;
  while (state.status !== "dead" && state.time < end) {
    const command: PastCommand | null = state.status === "choosing" ? { type: "choose", index: 0 } : policy(state);
    drafts.push(...sim.step(state, command ? [command] : [], STEP));
  }
  return { state, drafts };
}
