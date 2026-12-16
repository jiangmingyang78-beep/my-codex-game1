import geography from "@/data/forestWater.json";
import type { Point } from "./state";

export { geography };
export const woodlandMatureGrowth = 3;
export const shores = ["north", "south"] as const;
export type Shore = (typeof shores)[number];
export type Layer = "low" | "high";
export type BaySite = keyof typeof geography.bay.sites;
export const baySites = ["main", "west", "east"] as const;
export const patchStages = [
  "seed",
  "sprout",
  "fruit",
  "spent",
  "lost",
] as const;
type PatchStage = (typeof patchStages)[number];
export const legacyKinds = [
  "nursery-north",
  "nursery-south",
  "fruit-north",
  "fruit-south",
  "grove",
] as const;
export type LegacyKind = (typeof legacyKinds)[number];
export type FieldNote = {
  at: Point;
  label: string;
  day: number;
  minute: number;
};
type Migration = { day: number; side: Shore };
export type WaterAction = {
  id: `water-${string}`;
  label: string;
  run: () => void;
  priority?: number;
};

export const freshBay = () => ({
  valve: "gather" as "gather" | "split",
  shape: "gather" as "gather" | "split",
  laid: 0,
  load: 0,
  gathered: { main: false, west: false, east: false },
  lastDeer: 0,
  lastWolf: 0,
});

function pool(stock: number) {
  return { stock, nursery: false, rested: 0, used: 0, drift: 0 };
}

export function freshWater() {
  return {
    nest: {
      berth: "north" as Shore,
      bound: true,
      voyage: null as Migration | null,
      flight: null as Migration | null,
    },
    chamber: {
      visit: null as { layer: Layer; at: Point } | null,
      rope: false,
      roots: false,
      known: false,
      wood: false,
      seeds: false,
      planted: false,
      wolfDay: 0,
    },
    bay: freshBay(),
    pools: {
      north: pool(geography.shore.north.stock),
      south: pool(geography.shore.south.stock),
    },
    habitat: {
      growth: 0,
      ripeOn: 1,
      reserve: false,
      flight: null as Migration | null,
      patches: {} as Partial<Record<Shore, { day: number; stage: PatchStage }>>,
    },
    notes: {} as Record<string, FieldNote>,
    legacy: null as {
      kind: LegacyKind;
      originDay: number;
      note: FieldNote;
    } | null,
  };
}

export const waterDay = (day: number) =>
  ((day - 1) % geography.cycle.length) + 1;

export function waterLayer(day: number): Layer | null {
  const marker = waterDay(day);
  if (geography.archDays.includes(marker)) return "low";
  return geography.benchDays.includes(marker) ? "high" : null;
}

export function exposed(day: number, side: Shore) {
  const { from, until } = geography.shore[side];
  const marker = waterDay(day);
  return marker >= from && marker <= until;
}

export function roomWalkable(layer: Layer, { x, y }: Point) {
  const { chamber } = geography;
  const [left, top, right, bottom] = chamber[layer].floor;
  const spur = layer === "low" ? chamber.shaft : chamber.ledge;
  return (
    (x === spur.x && y === spur.y) ||
    (x >= left &&
      x <= right &&
      y >= top &&
      y <= bottom &&
      !chamber.pillars.some(([px, py]) => x === px && y === py))
  );
}
