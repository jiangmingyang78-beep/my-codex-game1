import type { RunState, Systems } from "@/core/types";

type Point = { x: number; y: number };
export type FireCircle = Point & { radius: number };

const CAMP_ENTRY_COOLDOWN_SEC = 10;

function withinRadius(dx: number, dy: number, radius: number) {
  if (Math.abs(dx) > radius || Math.abs(dy) > radius) return false;
  return Math.hypot(dx, dy) <= radius;
}

export function insideFireCircle(at: Point, circle: FireCircle): boolean {
  return (
    circle.radius > 0 &&
    withinRadius(at.x - circle.x, at.y - circle.y, circle.radius)
  );
}

export function createCampEntryTracker() {
  const previous = { x: 0, y: 0 };
  let coldOutside = false;
  let readyAt = 0;
  return (at: Point, circle: FireCircle, cold: boolean, nowSec: number) => {
    const inside = insideFireCircle(at, circle);
    const entered =
      inside &&
      !insideFireCircle(previous, circle) &&
      coldOutside &&
      nowSec >= readyAt;
    previous.x = at.x;
    previous.y = at.y;
    coldOutside = !inside && cold;
    if (entered) readyAt = nowSec + CAMP_ENTRY_COOLDOWN_SEC;
    return { inside, entered };
  };
}

/** Radius in pixels of the main campfire circle for the current camp level. */
export function campRadiusPx(state: RunState, sys: Systems): number {
  const tiles =
    sys.data.balance.camp.radiiTilesByLevel[String(state.campLevel)] ?? 0;
  return tiles * sys.data.tileSize;
}

/** Fire circle test: main campfire (radius by level) plus every permanently lit relay brazier. */
export function inFireCircle(
  state: RunState,
  sys: Systems,
  x: number,
  y: number,
): boolean {
  const { world, data } = sys;
  const camp = world.campfire;
  const r = campRadiusPx(state, sys);
  if (withinRadius(x - camp.x, y - camp.y, r)) return true;
  const relayR = data.balance.camp.relayRadiusTiles * data.tileSize;
  for (const id of data.relaySocketIds) {
    if (!state.changesByObjectId[id]?.lit) continue;
    const socket = world.objects.get(id);
    if (socket && withinRadius(x - socket.x, y - socket.y, relayR)) return true;
  }
  return false;
}

/** Visits every active fire source {x, y, radiusPx}; used by the scene light mask. */
export function forEachFireSource(
  state: RunState,
  sys: Systems,
  visit: (x: number, y: number, radiusPx: number, id: string) => void,
): void {
  const { world, data } = sys;
  visit(
    world.campfire.x,
    world.campfire.y,
    campRadiusPx(state, sys),
    data.worldObjects.mainCampfireId,
  );
  let fixtures = fixturesByWorld.get(world);
  if (!fixtures) {
    fixtures = world.objectList.filter(
      ({ kind }) =>
        kind === "relay_socket" || kind === "mirror_lamp" || kind === "beacon",
    );
    fixturesByWorld.set(world, fixtures);
  }
  for (const o of fixtures)
    if (state.changesByObjectId[o.id]?.lit)
      visit(o.x, o.y, fixtureRadius(o.kind, sys), o.id);
}

const fixturesByWorld = new WeakMap<
  Systems["world"],
  Systems["world"]["objectList"]
>();
export function fixtureRadius(kind: string, sys: Systems) {
  return (
    (kind === "mirror_lamp" ? 4.5 : sys.data.balance.camp.relayRadiusTiles) *
    sys.data.tileSize
  );
}
