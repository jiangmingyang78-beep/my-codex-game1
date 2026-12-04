import { campApproaches } from "./campApproach";
import {
  RAID_DIRECTIONS,
  type RaidDirection,
  raidDirectionAt,
} from "./nightForecast";

type Cell = { x: number; y: number };
const key = (x: number, y: number) => `${x},${y}`;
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
      parent = routes.get(key(marker.x, marker.y));
    }
    if (!parent || inCamp(marker.x, marker.y)) continue;
    const entry = key(marker.x, marker.y);
    const lane = entrances.get(entry) ?? { marker, cells: new Set<string>() };
    lane.cells.add(id);
    entrances.set(entry, lane);
  }
  let best = preferred && entrances.get(key(preferred.x, preferred.y));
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
      cell = key(next.x, next.y);
      next = routes.get(cell) ?? null;
    }
  }
  return { routes, spawnRoutes, defenseCells, marker: best?.marker };
}
