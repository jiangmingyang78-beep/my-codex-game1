import type data from "@/data/tensionDirector.json";
import { emitGameplayCue } from "./gas/gameplayCues";
import { drawIsolatedStream } from "./rngStreams";
import type { GameEvent } from "./types";

type Point = { x: number; y: number };
type Candidate = Point & { id: string };
type MicroRules = typeof data.director.micro;

export interface DarkApproach {
  hero: Point;
  tileSize: number;
  torchRadius(): number;
  approaching(): Iterable<Candidate>;
  lightAt(): (x: number, y: number) => number;
}

export function cueDarkApproach(
  state: { positions: Map<string, Point>; microCooldown: number; rng: number },
  input: DarkApproach,
  rules: MicroRules,
  events: GameEvent[],
): void {
  const { positions } = state;
  const torch = input.torchRadius();
  if (torch <= 0) {
    positions.clear();
    return;
  }
  const tile = input.tileSize;
  const inner = Math.max(
    tile * rules.minDistanceTiles,
    torch * rules.coreRatio,
  );
  const outer = Math.max(inner + tile, torch + tile * rules.edgeReachTiles);
  const { x, y } = input.hero;
  let distance = outer;
  let choice: Candidate | undefined;
  let light: ReturnType<DarkApproach["lightAt"]> | undefined;
  const next = new Map<string, Point>();
  for (const enemy of input.approaching()) {
    const d2 = (enemy.x - x) ** 2 + (enemy.y - y) ** 2;
    if (d2 > outer * outer) continue;
    const previous = positions.get(enemy.id);
    next.set(enemy.id, { x: enemy.x, y: enemy.y });
    if (
      state.microCooldown > 0 ||
      !previous ||
      d2 < inner * inner ||
      d2 > distance * distance
    )
      continue;
    const d = Math.sqrt(d2);
    if (
      Math.hypot(previous.x - x, previous.y - y) - d <
      rules.minApproachTiles * tile
    )
      continue;
    light ??= input.lightAt();
    if (
      light(enemy.x, enemy.y) > rules.maxLight ||
      (d === distance && choice && choice.id < enemy.id)
    )
      continue;
    choice = enemy;
    distance = d;
  }
  state.positions = next;
  if (!choice) return;
  state.microCooldown = rules.intervalSec;
  const cue =
    drawIsolatedStream(state) < rules.twigChance
      ? "director.cue.twig_snap"
      : "director.cue.dark_footstep";
  const sector = (2 * Math.PI) / rules.angleSectors;
  emitGameplayCue(events, [cue], cue, null, null, {
    angle: Math.round(Math.atan2(choice.y - y, choice.x - x) / sector) * sector,
    distance: Math.round(distance / tile),
    intensity: 0.25 + 0.75 * (1 - (distance - inner) / (outer - inner)),
  });
}
