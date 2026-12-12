import type { CampCritter, CampCritterSteering } from "./campCritters";
import { seededValue } from "./survivalNoise";

type Point = { x: number; y: number };
type Item = "wood" | "berry";
export type WorkCrop = {
  x: number;
  y: number;
  at: Point;
  kind: "plot" | "plant";
};
type WorkPile = {
  id: string;
  at: Point;
  items: Record<string, number>;
  byFire: boolean;
};
type Plan =
  | { kind: "water"; target: WorkCrop }
  | {
      kind: "haul" | "fuel";
      target: WorkPile;
      item: Item;
    };
interface Chore {
  worker: number;
  plan: Plan;
  path: Point[];
  waypoint: number;
  carrying: boolean;
}
interface WorkClock {
  nextAt?: number;
  round: number;
}
export interface CampCritterWork extends WorkClock {
  chore?: Chore;
}
export interface CritterWorkSite {
  enabled: boolean;
  seed: number;
  age: number;
  depot: Point;
  scan(): { crops: WorkCrop[]; piles: WorkPile[] };
  path(from: Point, to: Point): Point[] | undefined;
  walkable(at: Point): boolean;
  lowFuel(): boolean;
  water(target: WorkCrop): boolean;
  take(target: WorkPile, item: Item): boolean;
  drop(at: Point, item: Item): void;
  feedTwig(): boolean;
}

const delay = (seed: number, round: number) =>
  15 + seededValue(seed, round, 31, 93) * 10;
function reached(from: Point, to: Point) {
  const dx = from.x - to.x;
  const dy = from.y - to.y;
  return Math.abs(dx) < 0.1 && Math.abs(dy) < 0.1 && Math.hypot(dx, dy) < 0.1;
}

export function createCampCritterWork(saved?: WorkClock): CampCritterWork {
  return { round: saved?.round ?? 0, nextAt: saved?.nextAt };
}

function plans(site: CritterWorkSite): Plan[] {
  const { crops, piles } = site.scan();
  const work: Plan[] = [];
  if (site.lowFuel()) {
    for (const target of piles)
      if (target.items.wood > 0)
        work.push({ kind: "fuel", target, item: "wood" });
  }
  for (const target of crops) work.push({ kind: "water", target });
  for (const target of piles) {
    if (target.byFire) continue;
    if (target.items.wood > 0)
      work.push({ kind: "haul", target, item: "wood" });
    else if (target.items.berry > 0)
      work.push({ kind: "haul", target, item: "berry" });
  }
  return work;
}

type DeliveryPath = (from: Point) => Point[] | undefined;

function deliveryPath(site: CritterWorkSite, from: Point) {
  const resolve = (site as CritterWorkSite & { deliveryPath?: DeliveryPath })
    .deliveryPath;
  return resolve ? resolve(from) : site.path(from, site.depot);
}

function assign(
  flock: readonly CampCritter[],
  site: CritterWorkSite,
  round: number,
): Chore | undefined {
  const count = flock.length;
  const exactRotation =
    Number.isSafeInteger(round) &&
    round >= 0 &&
    Number.isSafeInteger(round + count);
  const first = exactRotation ? round % count : 0;
  for (const plan of plans(site)) {
    for (let i = 0; i < flock.length; i++) {
      const offset = first + i;
      const worker =
        exactRotation && flock.length === count
          ? offset < count
            ? offset
            : offset - count
          : (round + i) % flock.length;
      const path = site.path(flock[worker], plan.target.at);
      if (!path?.length) continue;
      if (plan.kind !== "water" && !deliveryPath(site, plan.target.at)?.length)
        break;
      return { worker, plan, path, waypoint: 0, carrying: false };
    }
  }
}

function restoreCarried(work: CampCritterWork, site: CritterWorkSite) {
  const chore = work.chore;
  work.chore = undefined;
  if (chore?.carrying && chore.plan.kind !== "water")
    site.drop(chore.plan.target.at, chore.plan.item);
}

/** Start at most one chore per cooldown for the entire flock. */
export function steerCampCritterWork(
  work: CampCritterWork,
  flock: readonly CampCritter[],
  site: CritterWorkSite,
): CampCritterSteering | undefined {
  if (!site.enabled) {
    restoreCarried(work, site);
    work.nextAt = undefined;
    return;
  }
  if (work.nextAt === undefined)
    work.nextAt = site.age + delay(site.seed, work.round++);
  if (!work.chore && flock.length && site.age >= work.nextAt) {
    work.nextAt = site.age + delay(site.seed, work.round);
    work.chore = assign(flock, site, work.round++);
  }
  const chore = work.chore;
  if (!chore) return;
  const waypoint = chore.path[chore.waypoint];
  if (site.walkable(waypoint)) return { worker: chore.worker, waypoint };
  restoreCarried(work, site);
}

export function finishCampCritterStep(
  work: CampCritterWork,
  flock: readonly CampCritter[],
  site: CritterWorkSite,
):
  | { kind: "watered" | "gathered" | "fueled"; at: Point; worker: number }
  | undefined {
  const chore = work.chore;
  if (!chore) return;
  const { worker, plan } = chore;
  const actor = flock[worker];
  if (!reached(actor, chore.path[chore.waypoint])) return;
  if (++chore.waypoint < chore.path.length) return;
  if (plan.kind === "water") {
    work.chore = undefined;
    if (site.water(plan.target))
      return { kind: "watered", at: plan.target.at, worker };
    return;
  }
  if (chore.carrying) {
    work.chore = undefined;
    const kind =
      plan.kind === "fuel" && site.feedTwig() ? "fueled" : "gathered";
    const at = chore.path[chore.path.length - 1];
    if (kind === "gathered") site.drop(at, plan.item);
    return { kind, at, worker };
  }
  const home = deliveryPath(site, actor);
  if (!home?.length || !site.take(plan.target, plan.item)) {
    work.chore = undefined;
    return;
  }
  chore.carrying = true;
  chore.path = home;
  chore.waypoint = 0;
}

export function carriedCritterItem(
  work: CampCritterWork,
  worker: number,
): Item | undefined {
  const chore = work.chore;
  if (chore?.worker === worker && chore.carrying && chore.plan.kind !== "water")
    return chore.plan.item;
}

interface GroundPile {
  items: Record<string, number>;
  landsAt: number;
}
/** Roll an in-flight unit back to its original tile in the serialized copy. */
export function critterGroundForSave(
  work: CampCritterWork,
  ground: Record<string, GroundPile>,
  age: number,
) {
  const chore = work.chore;
  if (!chore?.carrying || chore.plan.kind === "water") return ground;
  const { target, item } = chore.plan;
  const pile = ground[target.id];
  return {
    ...ground,
    [target.id]: {
      landsAt: pile?.landsAt ?? age,
      items: { ...pile?.items, [item]: (pile?.items[item] ?? 0) + 1 },
    },
  };
}
