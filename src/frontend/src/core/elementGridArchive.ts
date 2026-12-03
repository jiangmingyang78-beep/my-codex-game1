import rules from "@/data/elements.json";
import { type WorldLayers, unpackSparse } from "./rleSaveCodec";

export function readElementRows(
  raw: unknown,
  layers: WorldLayers,
): Iterable<readonly number[]> {
  if (layers.elements) return unpackSparse(layers.elements, 3);
  return Array.isArray(raw) ? raw : [];
}

export function* validElementRows(
  rows: Iterable<unknown>,
): Iterable<readonly number[]> {
  let count = 0;
  for (const row of rows) {
    if (++count > rules.maxChangedTiles) break;
    if (!Array.isArray(row) || row.length !== 5) continue;
    const [x, y, embers, melt, frost] = row;
    if (
      Number.isSafeInteger(x) &&
      Number.isSafeInteger(y) &&
      Number.isFinite(embers) &&
      Number.isFinite(melt) &&
      Number.isFinite(frost) &&
      (embers > 0 || melt > 0 || frost > 0)
    )
      yield row;
  }
}
