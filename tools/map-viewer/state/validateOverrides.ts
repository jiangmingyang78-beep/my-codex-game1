import { validateOverrides as validate } from "@/core/schema/auxiliary/overrides";
import type { MapSnapshot } from "../types";

export function validateOverrides(
  raw: unknown,
  map: MapSnapshot,
  items: Set<string>,
  enemies: Set<string>,
  regions: Set<string>,
) {
  return validate(raw, {
    ...map,
    solidAt: (tx, ty) => Boolean(map.solidMask[ty * map.width + tx]),
  }, items, enemies, regions);
}
