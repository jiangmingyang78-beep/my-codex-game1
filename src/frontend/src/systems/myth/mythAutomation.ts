import type { MachineState } from "@/core/machineProcessing";
import definitions from "@/data/mythFacilities.json";
import { survivalCellKey } from "../survival/survivalBiomes";
import type { MythState } from "./mythState";

export const altarRules = definitions.find((row) => row.kind === "process")!
  .parameters as { radius: number; heat: number; sanityRecovery: number };
const wellRules = definitions.find((row) => row.kind === "water")!
  .parameters as {
  radius: number;
  vatRefillRadius: number;
  chargeItemId: string;
  summerCooling: number;
  chargePerSec: number;
};
export const toriiRules = definitions.find((row) => row.kind === "ward")!
  .parameters as {
  radius: number;
  minSpan: number;
  maxSpan: number;
  halfWidth: number;
  durationDays: number;
  offering: string;
  speedMultiplier: number;
  damagePerSec: number;
};

type Point = { x: number; y: number };
type Ward = Point & { expires: number };
type Altar = Point & { cell: string };
type Corridor = {
  a: Point;
  b: Point;
  dx: number;
  dy: number;
  lengthSq: number;
};
type WardCoverage = {
  circles: readonly Point[];
  corridors: readonly Corridor[];
  day: number;
  expires: number;
};
type Layout = {
  stepwells: Point[];
  altars: Altar[];
  wards: Ward[];
  coverage?: WardCoverage;
};
const layouts = new WeakMap<MythState, Layout>();
const inside = (x: number, y: number, p: Point, radius: number) =>
  (x - p.x) ** 2 + (y - p.y) ** 2 <= radius ** 2;

function layoutFor(myth: MythState): Layout {
  const cached = layouts.get(myth);
  if (cached) return cached;
  const layout: Layout = { stepwells: [], altars: [], wards: [] };
  for (const key in myth.facilitiesByTile) {
    const site = myth.facilitiesByTile[key];
    if (site.id === "kamakura_dome" || site.id === "taiping_vat") continue;
    const [x, y] = key.split(",").map(Number);
    if (site.id === "agni_altar")
      layout.altars.push({ x, y, cell: String(survivalCellKey(x, y)) });
    else if (site.id === "baoli_stepwell") layout.stepwells.push({ x, y });
    else layout.wards.push({ x, y, expires: site.wardExpiresDay });
  }
  layouts.set(myth, layout);
  return layout;
}

export function addAutomationFacility(
  myth: MythState,
  kind: string,
  x: number,
  y: number,
) {
  if (
    kind !== "agni_altar" &&
    kind !== "baoli_stepwell" &&
    kind !== "torii_ward"
  )
    return;
  myth.facilitiesByTile ??= {};
  myth.facilitiesByTile[`${x},${y}`] =
    kind === "torii_ward" ? { id: kind, wardExpiresDay: 0 } : { id: kind };
  layouts.delete(myth);
}

export function removeAutomationFacility(
  myth: MythState,
  x: number,
  y: number,
) {
  const key = `${x},${y}`;
  const sites = myth.facilitiesByTile;
  if (!sites || !Object.hasOwn(sites, key)) return;
  delete sites[key];
  layouts.delete(myth);
}

export function offerTorii(
  myth: MythState,
  stock: Record<string, number>,
  x: number,
  y: number,
  day: number,
) {
  const site = myth.facilitiesByTile?.[`${x},${y}`];
  if (
    site?.id !== "torii_ward" ||
    site.wardExpiresDay > day ||
    !(stock[toriiRules.offering] > 0)
  )
    return false;
  stock[toriiRules.offering]--;
  site.wardExpiresDay = day + toriiRules.durationDays;
  layouts.delete(myth);
  return true;
}

export function altarSites(myth: MythState): readonly Altar[] {
  return layoutFor(myth).altars;
}

export function altarWorking(
  states: Record<string, MachineState>,
  cell: string,
) {
  const state = states[cell];
  return state?.hp > 0 && state.job === "working";
}

export function altarAuraAt(
  myth: MythState,
  states: Record<string, MachineState>,
  x: number,
  y: number,
) {
  for (const site of altarSites(myth)) {
    if (
      altarWorking(states, site.cell) &&
      inside(x, y, site, altarRules.radius)
    )
      return true;
  }
  return false;
}

export function stepwellAt(
  myth: MythState,
  x: number,
  y: number,
  forVat = false,
) {
  const radius = forVat ? wellRules.vatRefillRadius : wellRules.radius;
  for (const well of layoutFor(myth).stepwells) {
    if (inside(x, y, well, radius)) return true;
  }
  return false;
}

export function refillAtStepwell(
  myth: MythState,
  stock: Record<string, number>,
  x: number,
  y: number,
  capacity: number,
) {
  if (stock.water >= capacity || !stepwellAt(myth, x, y)) return false;
  stock.water = capacity;
  return true;
}

export function stepwellClimate(
  myth: MythState,
  x: number,
  y: number,
  season: string,
  stock: Readonly<Record<string, number>>,
) {
  if (season !== "summer" || !stepwellAt(myth, x, y)) return undefined;
  return stock[wellRules.chargeItemId] > 0 ? chargedWell : coolWell;
}

const coolWell = { cooling: wellRules.summerCooling, chargePerSec: 0 };
const chargedWell = { ...coolWell, chargePerSec: wellRules.chargePerSec };

export function wardCoverage(myth: MythState, day: number): WardCoverage {
  const layout = layoutFor(myth);
  const cached = layout.coverage;
  if (cached && day >= cached.day && day < cached.expires) return cached;
  const circles = layout.wards.filter((site) => site.expires > day);
  const corridors: Corridor[] = [];
  let expires = Number.POSITIVE_INFINITY;
  for (let i = 0; i < circles.length; i++) {
    const a = circles[i];
    expires = Math.min(expires, a.expires);
    for (let j = i + 1; j < circles.length; j++) {
      const b = circles[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const lengthSq = dx * dx + dy * dy;
      if (
        lengthSq >= toriiRules.minSpan ** 2 &&
        lengthSq <= toriiRules.maxSpan ** 2
      )
        corridors.push({ a, b, dx, dy, lengthSq });
    }
  }
  layout.coverage = { circles, corridors, day, expires };
  return layout.coverage;
}

export function toriiWardAt(
  myth: MythState,
  x: number,
  y: number,
  day: number,
) {
  const { circles, corridors } = wardCoverage(myth, day);
  for (const { a, dx, dy, lengthSq } of corridors) {
    const rx = x - a.x;
    const ry = y - a.y;
    const along = rx * dx + ry * dy;
    const across = rx * dy - ry * dx;
    if (
      along >= 0 &&
      along <= lengthSq &&
      across ** 2 <= toriiRules.halfWidth ** 2 * lengthSq
    )
      return "corridor";
  }
  for (const site of circles) {
    if (inside(x, y, site, toriiRules.radius)) return "circle";
  }
}
