import { type Rng, createRng, rollRun } from "@/core/rng";

export const BITE_WINDOW_SEC = 1.2;
const WAIT_MIN_SEC = 2;
const WAIT_MAX_SEC = 5;

export interface IceFishingState {
  phase: "idle" | "waiting" | "bite";
  remaining: number;
  rngState: number;
}

export function createIceFishing(rngState: number): IceFishingState {
  return { phase: "idle", remaining: 0, rngState: rngState >>> 0 };
}

function waitForBite(state: IceFishingState) {
  state.phase = "waiting";
  state.remaining =
    WAIT_MIN_SEC + rollRun(state) * (WAIT_MAX_SEC - WAIT_MIN_SEC);
}

export function cancelIceFishing(state: IceFishingState): void {
  state.phase = "idle";
  state.remaining = 0;
}

export function pressIceFishing(
  state: IceFishingState,
): "cast" | "catch" | undefined {
  if (state.phase === "idle") {
    waitForBite(state);
    return "cast";
  }
  if (state.phase === "bite") {
    cancelIceFishing(state);
    return "catch";
  }
}

/** Advances simulation time and reports a bite only if its window is still open. */
export function tickIceFishing(state: IceFishingState, dt: number): boolean {
  if (state.phase === "idle") return false;
  let newBite = false;
  let left = dt;
  while (left >= state.remaining) {
    left -= state.remaining;
    if (state.phase === "waiting") {
      newBite = true;
      state.phase = "bite";
      state.remaining = BITE_WINDOW_SEC;
    } else {
      newBite = false;
      waitForBite(state);
    }
  }
  state.remaining -= left;
  return newBite;
}

export function rollFishingLoot<T extends { weight: number }>(
  loot: readonly T[],
  random: Rng,
): T {
  let choice = random() * loot.reduce((sum, entry) => sum + entry.weight, 0);
  for (const entry of loot) {
    choice -= entry.weight;
    if (choice < 0) return entry;
  }
  return loot[loot.length - 1];
}

type Cell = { x: number; y: number };
interface FishingSpot extends Cell {
  dx: number;
  dy: number;
}
export interface IceFishingLayout {
  spots: FishingSpot[];
  pond?: Cell;
}

const SIDES = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;
const MAX_SHORE_DISTANCE = 24;
export const fishingPondOffsets = [
  [0, 0],
  [1, 0],
  [0, 1],
  [1, 1],
] as const;

/** Pick reachable ice beside water, or a small pond surrounded by walkable land. */
export function placeIceFishing(
  seed: number,
  origin: Cell,
  grid: {
    width: number;
    height: number;
    tileAt: (x: number, y: number) => number;
    walkable: (x: number, y: number) => boolean;
    available: (x: number, y: number) => boolean;
    pondWaterAllowed: (x: number, y: number) => boolean;
  },
): IceFishingLayout {
  const within = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < grid.width && y < grid.height;
  const rand = createRng(seed ^ 0x49cef152);
  const desired = 1 + Number(rand() < 0.5);
  const queue = [{ ...origin, steps: 0 }];
  const seen = new Set([origin.y * grid.width + origin.x]);
  const shores: { spot: FishingSpot; score: number }[] = [];
  for (const { x, y, steps } of queue) {
    let shore: (typeof SIDES)[number] | undefined;
    for (const side of SIDES) {
      const nx = x + side[0];
      const ny = y + side[1];
      if (within(nx, ny) && grid.tileAt(nx, ny) === 5) {
        shore = side;
        break;
      }
    }
    if (shore && grid.walkable(x, y) && grid.available(x, y)) {
      const [dx, dy] = shore;
      shores.push({
        spot: { x, y, dx, dy },
        score: steps + rand() * 2 - (grid.tileAt(x, y) === 4 ? 4 : 0),
      });
    }
    if (steps >= MAX_SHORE_DISTANCE) continue;
    for (const [dx, dy] of SIDES) {
      const nx = x + dx;
      const ny = y + dy;
      const key = ny * grid.width + nx;
      if (!within(nx, ny) || seen.has(key) || !grid.walkable(nx, ny)) continue;
      seen.add(key);
      queue.push({ x: nx, y: ny, steps: steps + 1 });
    }
  }
  const spots: FishingSpot[] = [];
  // At most two shores are needed. Keep the first encounter on a score tie.
  let best: (typeof shores)[number] | undefined;
  for (const shore of shores) {
    if (!best || shore.score < best.score) best = shore;
  }
  if (best) {
    const first = best.spot;
    spots.push(first);
    if (desired === 2) {
      let second: (typeof shores)[number] | undefined;
      for (const shore of shores) {
        const { x, y } = shore.spot;
        if (
          Math.abs(x - first.x) + Math.abs(y - first.y) >= 4 &&
          (!second || shore.score < second.score)
        )
          second = shore;
      }
      if (second) spots.push(second.spot);
    }
    return { spots };
  }

  for (const { x, y, steps } of queue) {
    if (steps < 7 || !within(x - 1, y - 1) || !within(x + 2, y + 2)) continue;
    if (
      !fishingPondOffsets.every(([dx, dy]) =>
        grid.pondWaterAllowed(x + dx, y + dy),
      )
    )
      continue;
    // A connected ring leaves every original entrance reachable after adding water.
    let ringOpen = true;
    for (let dy = -1; dy <= 2; dy++)
      for (let dx = -1; dx <= 2; dx++) {
        if (!grid.walkable(x + dx, y + dy)) ringOpen = false;
      }
    if (!ringOpen) continue;
    const banks = [
      [
        { x: x - 1, y, dx: 1, dy: 0 },
        { x: x + 2, y: y + 1, dx: -1, dy: 0 },
      ],
      [
        { x, y: y - 1, dx: 0, dy: 1 },
        { x: x + 1, y: y + 2, dx: 0, dy: -1 },
      ],
    ];
    for (const pair of banks) {
      // Evaluate both shores in the same order even when only one is needed.
      const first = grid.available(pair[0].x, pair[0].y);
      const second = grid.available(pair[1].x, pair[1].y);
      if (first || second)
        return {
          pond: { x, y },
          spots: first
            ? second && desired === 2
              ? pair
              : [pair[0]]
            : [pair[1]],
        };
    }
  }
  return { spots };
}
