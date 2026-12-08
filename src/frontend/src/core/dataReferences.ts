import { invalid } from "./schemaChecks";

export function index<T>(rows: readonly T[], key: (row: T) => string) {
  return new Map(rows.map((row) => [key(row), row]));
}

export function catalogIds(
  ids: readonly string[],
  known: ReadonlyMap<string, unknown>,
  field: string,
) {
  const seen = new Set(ids);
  for (const id of known.keys())
    if (!seen.has(id))
      invalid(`catalogDefinitions.json.${field}`, `missing id ${id}`);
}
