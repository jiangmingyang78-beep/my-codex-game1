import itemCatalog from "@/data/items.json";
import type { RecipeRow } from "./store";

const outputNames = new Map(
  itemCatalog.items.map(({ id, name }) => [id, name.toLowerCase()]),
);

export function matchesCraftSearch(row: RecipeRow, words: readonly string[]) {
  const name = row.name.toLowerCase();
  const output = row.outputItemId && outputNames.get(row.outputItemId);
  return words.every(
    (word) =>
      name.includes(word) ||
      output?.includes(word) ||
      row.materials.some((material) =>
        material.name.toLowerCase().includes(word),
      ),
  );
}
