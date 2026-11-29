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
      if (
        parents.has(k) ||
        Math.hypot(x - camp.x, y - camp.y) > radius ||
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
