import { integer, point, record } from "./saveValues";
import { type ForestState, type Point, balance } from "./state";
import { distance } from "./terrain";
import {
  type FieldNote,
  baySites,
  geography,
  legacyKinds,
  patchStages,
  roomWalkable,
  shores,
  waterLayer,
} from "./waterState";

type Water = ForestState["water"];

function migration(
  value: unknown,
  day: number,
): value is NonNullable<Water["nest"]["voyage"]> {
  return (
    record(value) &&
    value.day === day &&
    shores.some((side) => side === value.side)
  );
}

function nest(
  value: unknown,
  day: number,
  minute: number,
): value is Water["nest"] {
  return (
    record(value) &&
    shores.some((id) => id === value.berth) &&
    typeof value.bound === "boolean" &&
    (value.voyage === null ||
      (migration(value.voyage, day) &&
        value.voyage.side !== value.berth &&
        !value.bound &&
        minute < geography.nest.landing &&
        value.flight === null)) &&
    (value.flight === null ||
      (migration(value.flight, day) && value.flight.side === value.berth))
  );
}

function chamber(
  value: unknown,
  day: number,
  bank: Point,
): value is Water["chamber"] {
  if (
    !record(value) ||
    !integer(value.wolfDay, 0, day) ||
    !["rope", "roots", "known", "wood", "seeds", "planted"].every(
      (key) => typeof value[key] === "boolean",
    )
  )
    return false;
  if (value.visit === null) return true;
  const layer = waterLayer(day);
  return (
    layer !== null &&
    record(value.visit) &&
    value.visit.layer === layer &&
    point(value.visit.at) &&
    roomWalkable(layer, value.visit.at) &&
    distance(bank, geography.chamber[layer].bank) === 0 &&
    (layer === "low" || value.rope === true || value.roots === true)
  );
}

function bay(value: unknown, day: number): value is Water["bay"] {
  if (!record(value) || !integer(value.laid, 0, day) || !record(value.gathered))
    return false;
  const gathered = value.gathered;
  return (
    (value.valve === "gather" || value.valve === "split") &&
    (value.shape === "gather" || value.shape === "split") &&
    integer(value.load, 0, 6) &&
    (value.laid === 0 || day - value.laid <= geography.bay.expiresAfter) &&
    integer(value.lastDeer, 0, day) &&
    integer(value.lastWolf, 0, day) &&
    baySites.every((id) => typeof gathered[id] === "boolean")
  );
}

function pool(value: unknown, day: number) {
  return (
    record(value) &&
    integer(value.stock, 0, geography.habitat.maxSnails) &&
    typeof value.nursery === "boolean" &&
    integer(value.rested, 0, 2) &&
    integer(value.used, 0, day) &&
    integer(value.drift, 0, day)
  );
}

function habitat(value: unknown, day: number): value is Water["habitat"] {
  if (!record(value) || !record(value.patches)) return false;
  return (
    integer(value.growth, 0, 3) &&
    integer(value.ripeOn, 1, day + geography.habitat.ripeDays) &&
    typeof value.reserve === "boolean" &&
    (value.flight === null || migration(value.flight, day)) &&
    Object.entries(value.patches).every(
      ([side, patch]) =>
        shores.some((id) => id === side) &&
        record(patch) &&
        integer(patch.day, 1, day) &&
        patchStages.some((stage) => stage === patch.stage),
    )
  );
}

function fieldNote(value: unknown, day: number): value is FieldNote {
  return (
    record(value) &&
    point(value.at) &&
    typeof value.label === "string" &&
    value.label.length > 0 &&
    value.label.length <= 256 &&
    integer(value.day, 1, day) &&
    integer(value.minute, balance.dawn, balance.dayEnd - 1)
  );
}

function legacy(value: unknown): value is Water["legacy"] {
  return (
    value === null ||
    (record(value) &&
      integer(value.originDay, geography.inheritDay) &&
      legacyKinds.some((id) => id === value.kind) &&
      fieldNote(value.note, value.originDay))
  );
}

export function validWater(
  value: unknown,
  day: number,
  minute: number,
  bank: Point,
): value is Water {
  if (!record(value) || !record(value.pools) || !record(value.notes))
    return false;
  const notes = Object.entries(value.notes);
  return (
    nest(value.nest, day, minute) &&
    chamber(value.chamber, day, bank) &&
    bay(value.bay, day) &&
    pool(value.pools.north, day) &&
    pool(value.pools.south, day) &&
    habitat(value.habitat, day) &&
    notes.length <= 32 &&
    notes.every(
      ([key, note]) => /^[a-z][a-z-]{0,31}$/.test(key) && fieldNote(note, day),
    ) &&
    legacy(value.legacy)
  );
}
