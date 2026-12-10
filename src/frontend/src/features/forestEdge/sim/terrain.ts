import config from "@/data/forestEdge.json";
import {
  type ForestState,
  type Point,
  type Trail,
  belt,
  fencePosts,
  height,
  landmarks,
  points,
  rocks,
  trees,
  width,
} from "./state";
import { exposed, geography, roomWalkable, shores } from "./waterState";

const directions = points([
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
]);
export const distance = (a: Point, b: Point) =>
  Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const tileKey = ({ x, y }: Point) => y * width + x;
export const offset = (a: Point, b: Point): Point => ({
  x: a.x + b.x,
  y: a.y + b.y,
});
export const near = (state: ForestState, point: Point) =>
  !state.water.chamber.visit && distance(state.player, point) <= 1;
export const position = (state: ForestState) =>
  state.water.chamber.visit?.at ?? state.player;
export const isWater = (x: number, y: number) =>
  x >= 33 - Number(y < 4 || (y > 10 && y < 14)) || (x < 3 && y < 4);

const blocked = new Set([...trees, ...rocks].map(tileKey));
const fenceTiles = new Set(fencePosts.map(tileKey));
const beltIndices = new Map(
  belt.map((point, index) => [tileKey(point), index]),
);
const trails = {
  short: points(config.trails.short),
  long: points(config.trails.long),
};

export function passable(state: ForestState, point: Point, animal = false) {
  const { x, y } = point;
  if (x < 1 || y < 1 || x >= width - 1 || y >= height - 1) return false;
  if (isWater(x, y))
    return (
      !animal &&
      x >= 33 &&
      shores.some(
        (side) => y === geography.shore[side].bed.y && exposed(state.day, side),
      )
    );
  const key = tileKey(point);
  const tree = beltIndices.get(key);
  return (
    !blocked.has(key) &&
    (tree === undefined || state.cuts[tree] > 0) &&
    !(state.fence && fenceTiles.has(key)) &&
    !(animal && state.fence && x >= 18 && x <= 22 && y >= 14 && y <= 16)
  );
}

// One breadth-first search serves both exact destinations and blocked-tile clicks.
// A null result is unreachable, while an empty path means already at the goal.
export function route(
  state: ForestState,
  from: Point,
  to: Point,
  animal = false,
  adjacent = false,
): Point[] | null {
  return findRoute(
    from,
    to,
    (point) => passable(state, point, animal),
    adjacent,
  );
}

export function walkingRoute(state: ForestState, to: Point) {
  const visit = state.water.chamber.visit;
  const canWalk = visit
    ? (point: Point) => roomWalkable(visit.layer, point)
    : (point: Point) => passable(state, point);
  return findRoute(position(state), to, canWalk, !canWalk(to));
}

function findRoute(
  from: Point,
  to: Point,
  canWalk: (point: Point) => boolean,
  adjacent: boolean,
): Point[] | null {
  if (!adjacent && !canWalk(to)) return null;
  const queue = [from];
  const parents = new Map([[tileKey(from), -1]]);
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    if (distance(current, to) <= Number(adjacent)) {
      const path = [];
      for (
        let index = i;
        index >= 0;
        index = parents.get(tileKey(queue[index]))!
      ) {
        if (index > 0) path.push(queue[index]);
      }
      return path.reverse();
    }
    for (const direction of directions) {
      const next = offset(current, direction);
      const key = tileKey(next);
      if (canWalk(next) && !parents.has(key)) {
        parents.set(key, i);
        queue.push(next);
      }
    }
  }
  return null;
}

export function journey(state: ForestState, stops: Point[], animal = false) {
  const path = [stops[0]];
  for (let i = 1; i < stops.length; i++) {
    const leg = route(state, stops[i - 1], stops[i], animal);
    if (!leg) return null;
    path.push(...leg);
  }
  return path;
}

export function homeTrail(state: ForestState, trail: Trail) {
  return journey(state, [landmarks.lookout, ...trails[trail], landmarks.home]);
}
