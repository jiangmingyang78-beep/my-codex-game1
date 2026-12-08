import { resolveBlueprints } from "./blueprintResolver";

const lists = {
  enemies: "enemies",
  items: "items",
  recipes: "recipes",
} as const;
const object = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const inherits = (value: unknown) =>
  object(value) && Object.hasOwn(value, "extends");

/** Let the structural schemas diagnose malformed non-blueprint rows. */
export function prepareBlueprints<T extends Record<string, unknown>>(
  input: T,
  detach = false,
): T {
  const prepared: Record<string, unknown> = { ...input };
  for (const [file, field] of Object.entries(lists)) {
    const table = input[file];
    if (!object(table) || !Array.isArray(table[field])) continue;
    const rows = table[field];
    if (rows.some(inherits))
      prepared[file] = {
        ...table,
        [field]: resolveBlueprints(rows, `${file}.json.${field}`),
      };
    else if (detach) prepared[file] = structuredClone(table);
  }
  const equipment = input.mythEquipment;
  if (Array.isArray(equipment)) {
    if (equipment.some(inherits))
      prepared.mythEquipment = resolveBlueprints(
        equipment,
        "mythEquipment.json",
      );
    else if (detach) prepared.mythEquipment = structuredClone(equipment);
  }
  const recipes = input.survivalRecipes;
  if (object(recipes)) {
    if (Object.values(recipes).some(inherits)) {
      const authorRows = Object.entries(recipes).map(([key, row]) => ({
        ...(object(row) ? row : { invalid: row }),
        key,
      }));
      prepared.survivalRecipes = Object.fromEntries(
        resolveBlueprints(authorRows, "survivalRecipes.json", "key").map(
          ({ key, ...row }) => [key, row],
        ),
      );
    } else if (detach) prepared.survivalRecipes = structuredClone(recipes);
  }
  return prepared as T;
}
