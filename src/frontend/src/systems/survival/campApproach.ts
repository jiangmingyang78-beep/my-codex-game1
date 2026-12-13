import {
  RAID_DIRECTIONS,
  type RaidDirection,
  raidDirectionAt,
} from "./nightForecast";

interface Cell {
  x: number;
  y: number;
}

/** Breadth-first paths back to the hearth. Solid terrain/closed gates split the frontier. */
export function campApproaches(
  camp: Cell,
  radius: number,
  walkable: (x: number, y: number) => boolean,
  canStep?: (from: Cell, to: Cell) => boolean,
) {
  const key = (x: number, y: number) => `${x},${y}`;
  // This inner square is well within the circle; check boundary cases exactly.
  const inner = radius >= 1 ? radius * 0.7 : -1;
  const queue = [camp];
  const parents = new Map<string, Cell | null>([[key(camp.x, camp.y), null]]);
  for (let i = 0; i < queue.length; i++) {
    const here = queue[i];
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const x = here.x + dx;
      const y = here.y + dy;
      const k = key(x, y);
      if (parents.has(k)) continue;
      const ox = x - camp.x;
      const oy = y - camp.y;
      const ax = Math.abs(ox);
      const ay = Math.abs(oy);
      if (
        (ax > radius && !Number.isNaN(oy)) ||
        (ay > radius && !Number.isNaN(ox)) ||
        (!(ax <= inner && ay <= inner) && Math.hypot(ox, oy) > radius) ||
        !walkable(x, y)
      )
        continue;
      const next = { x, y };
      if (canStep && !canStep(here, next)) continue;
      parents.set(k, here);
      queue.push(next);
    }
  }
  return parents;
}

/** Bounded LRU for helper routes; a hot start survives new origins. */
export class CampRouteCache {
  private readonly routes = new Map<
    string,
    ReturnType<typeof campApproaches>
  >();
  private obstacleVersion = -1;
  private walkable?: (x: number, y: number) => boolean;
  constructor(private readonly capacity: number) {}

  get(
    camp: Cell,
    version: number,
    radius: number,
    walkable: (x: number, y: number) => boolean,
  ) {
    if (this.obstacleVersion !== version || this.walkable !== walkable) {
      this.obstacleVersion = version;
      this.walkable = walkable;
      this.routes.clear();
    }
    const key = `${camp.x},${camp.y},${radius}`;
    const saved = this.routes.get(key);
    if (saved) {
      this.routes.delete(key);
      this.routes.set(key, saved);
      return saved;
    }
    const route = campApproaches(camp, radius, walkable);
    if (this.capacity <= 0) return route;
    if (this.routes.size >= this.capacity) {
      const first = this.routes.keys().next();
      if (!first.done) this.routes.delete(first.value);
    }
    this.routes.set(key, route);
    return route;
  }
}

const approachKey = (x: number, y: number) => `${x},${y}`;
type Lane = { marker: Cell; cells: Set<string> };

/** Pick the busiest entrance on this side and keep only spawn routes through it. */
export function raidApproach(
  camp: Cell,
  direction: RaidDirection,
  minRadius: number,
  maxRadius: number,
  walkable: (x: number, y: number) => boolean,
  inCamp: (x: number, y: number) => boolean,
  preferred?: Cell,
) {
  const side = RAID_DIRECTIONS[direction];
  const routes = campApproaches(
    camp,
    maxRadius + 1,
    (x, y) =>
      walkable(x, y) &&
      (inCamp(x, y) || raidDirectionAt(camp, { x, y }) === direction),
    (from, to) => {
      const fromInside = inCamp(from.x, from.y);
      if (fromInside === inCamp(to.x, to.y)) return true;
      const inside = fromInside ? from : to;
      const outside = fromInside ? to : from;
      return outside.x - inside.x === side.x && outside.y - inside.y === side.y;
    },
  );
  const entrances = new Map<string, Lane>();
  for (const id of routes.keys()) {
    const [x, y] = id.split(",").map(Number);
    const distance = Math.hypot(x - camp.x, y - camp.y);
    if (
      distance < minRadius ||
      distance > maxRadius ||
      raidDirectionAt(camp, { x, y }) !== direction
    )
      continue;
    let marker = { x, y };
    let parent = routes.get(id);
    while (parent && !inCamp(parent.x, parent.y)) {
      marker = parent;
      parent = routes.get(approachKey(marker.x, marker.y));
    }
    if (!parent || inCamp(marker.x, marker.y)) continue;
    const entry = approachKey(marker.x, marker.y);
    const lane = entrances.get(entry) ?? { marker, cells: new Set<string>() };
    lane.cells.add(id);
    entrances.set(entry, lane);
  }
  let best = preferred && entrances.get(approachKey(preferred.x, preferred.y));
  if (!best)
    for (const lane of entrances.values()) {
      if (!best || lane.cells.size > best.cells.size) best = lane;
    }
  const spawnRoutes = new Map<string, Cell | null>();
  const defenseCells = new Set<string>();
  for (const id of best?.cells ?? []) {
    const parent = routes.get(id) ?? null;
    spawnRoutes.set(id, parent);
    let next = parent;
    let cell = id;
    while (!defenseCells.has(cell)) {
      defenseCells.add(cell);
      if (!next || inCamp(next.x, next.y)) break;
      cell = approachKey(next.x, next.y);
      next = routes.get(cell) ?? null;
    }
  }
  return { routes, spawnRoutes, defenseCells, marker: best?.marker };
}
