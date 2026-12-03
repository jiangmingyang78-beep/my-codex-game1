import { isRecord } from "./saveMigration";

const encounterIdPattern = /^[a-z][a-z0-9_]*@-?\d+,-?\d+$/;

function encounterIds(
  list: unknown,
  discovered?: ReadonlySet<string>,
): Set<string> {
  const ids = new Set<string>();
  if (!Array.isArray(list)) return ids;
  for (const id of list) {
    if (
      typeof id === "string" &&
      (discovered ? discovered.has(id) : encounterIdPattern.test(id))
    ) {
      ids.add(id);
    }
  }
  return ids;
}

/** Survival worlds have independent slots. Both directions use the same JSON-safe representation. */
export function encounterProgressForSave(
  value: unknown,
): import("../systems/survival/landmarks").EncounterProgress {
  const data = isRecord(value) ? value : {};
  const discovered = encounterIds(data.discovered);
  return {
    discovered: [...discovered],
    spent: [...encounterIds(data.spent, discovered)],
  };
}
