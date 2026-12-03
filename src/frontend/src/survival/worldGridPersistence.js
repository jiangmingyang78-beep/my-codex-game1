import { packSparse, unpackSparse } from "../core/rleSaveCodec.ts";
import {
  survivalCellCoordinates,
  survivalCellKey,
} from "../systems/survival/survivalBiomes.ts";

const overlays = new WeakMap();

export const terrainOverride = (survival, id) =>
  overlays.get(survival)?.get(id);

export function packTerrainChanges(removed, terrainTile) {
  function* rows() {
    for (const id of removed) {
      const [x, y] = survivalCellCoordinates(id);
      if (Number.isSafeInteger(x) && Number.isSafeInteger(y))
        yield [x, y, terrainTile ? terrainTile(x, y) + 2 : 1];
    }
  }
  return packSparse(rows());
}

export function readTerrainChanges(survival, entries) {
  const removed = [];
  const overrides = new Map();
  for (const [x, y, type] of unpackSparse(entries)) {
    if (type < 1 || type > 11 || removed.length >= 65536)
      throw new Error("invalid_terrain_grid");
    const id = survivalCellKey(x, y);
    removed.push(id);
    if (type >= 2) overrides.set(id, type - 2);
  }
  if (overrides.size) overlays.set(survival, overrides);
  return removed;
}
