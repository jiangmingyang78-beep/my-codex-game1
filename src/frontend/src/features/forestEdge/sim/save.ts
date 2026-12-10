import { integer, point, record } from "./saveValues";
import {
  type ForestState,
  type Growth,
  type Night,
  type Point,
  type Track,
  balance,
  belt,
  height,
  planIds,
  width,
} from "./state";
import { passable } from "./terrain";
import { validWater } from "./waterSave";
import { freshWater } from "./waterState";
const path = (value: unknown): value is Point[] =>
  Array.isArray(value) && value.length <= width * height && value.every(point);
const track = (value: unknown): value is Track =>
  record(value) &&
  (value.kind === "wolf" || value.kind === "deer") &&
  point(value);
const growth = (value: unknown): value is Growth =>
  record(value) && integer(value.age, 0, 3) && integer(value.ready, 0, 3);

function night(value: unknown): value is Night {
  return (
    record(value) &&
    path(value.wolf) &&
    path(value.deer) &&
    typeof value.guard === "boolean" &&
    typeof value.bit === "boolean" &&
    integer(value.damage, 0, balance.maxCrops) &&
    integer(value.biteAt, balance.dusk, balance.dayEnd) &&
    (value.pursuit === null || point(value.pursuit))
  );
}

function dates(value: unknown, day: number): value is number[] {
  return (
    Array.isArray(value) &&
    value.length === belt.length &&
    value.every((entry) => integer(entry, 0, day))
  );
}

function forestSave(
  value: unknown,
): value is Omit<ForestState, "water"> & { water?: unknown } {
  if (
    !record(value) ||
    value.version !== 1 ||
    !integer(value.day, 1) ||
    !integer(value.minute, balance.dawn, balance.dayEnd - 1)
  )
    return false;
  const { cuts, saplings } = value;
  return (
    (value.minute >= balance.dusk
      ? night(value.night)
      : value.night === null) &&
    point(value.player) &&
    integer(value.health, 1, balance.maxHealth) &&
    integer(value.wood) &&
    integer(value.food) &&
    integer(value.herbs) &&
    integer(value.crops, 0, balance.maxCrops) &&
    integer(value.soil, 0, 3) &&
    dates(cuts, value.day) &&
    dates(saplings, value.day) &&
    saplings.every((day, index) => day === 0 || integer(cuts[index], 1, day)) &&
    planIds.some((plan) => plan === value.plan) &&
    typeof value.worked === "boolean" &&
    typeof value.fence === "boolean" &&
    (value.bait === "off" || value.bait === "edge" || value.bait === "far") &&
    integer(value.lastHarvest, 0, value.day) &&
    integer(value.wolfRetreat, 0, value.day + 2) &&
    integer(value.wolfHit, 0, value.day) &&
    record(value.plants) &&
    growth(value.plants.fern) &&
    growth(value.plants.berry) &&
    Array.isArray(value.tracks) &&
    value.tracks.length <= width * height &&
    value.tracks.every(track) &&
    typeof value.last === "string" &&
    value.last.length <= 500
  );
}

export function parseForestSave(value: unknown): ForestState | null {
  if (!forestSave(value)) return null;
  const water = value.water === undefined ? freshWater() : value.water;
  if (!validWater(water, value.day, value.minute, value.player)) return null;
  const restored = { ...value, water };
  return passable(restored, restored.player) ? restored : null;
}
