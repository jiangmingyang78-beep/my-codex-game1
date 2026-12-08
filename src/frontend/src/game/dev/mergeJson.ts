import { isRecord } from "@/core/saveMigration";

export function mergeJson(
  previous: unknown,
  next: unknown,
  authored?: unknown,
): unknown {
  if (
    authored !== undefined &&
    JSON.stringify(authored) === JSON.stringify(next)
  )
    return previous;
  if (Array.isArray(previous) && Array.isArray(next)) {
    // Registry rows keep their identity even when their order changes.
    const names = new Map(
      previous.flatMap((row) =>
        isRecord(row) && typeof row.id === "string"
          ? [[row.id, row] as const]
          : [],
      ),
    );
    const rows = next.map((row, i) =>
      mergeJson(
        isRecord(row) && typeof row.id === "string"
          ? names.get(row.id)
          : previous[i],
        row,
      ),
    );
    previous.length = rows.length;
    rows.forEach((row, i) => {
      previous[i] = row;
    });
    return previous;
  }
  if (isRecord(previous) && isRecord(next)) {
    const baseline = isRecord(authored) ? authored : undefined;
    for (const key of Object.keys(baseline ?? previous))
      if (!Object.hasOwn(next, key)) delete previous[key];
    for (const [key, value] of Object.entries(next)) {
      if (Object.hasOwn(previous, key))
        previous[key] = mergeJson(previous[key], value, baseline?.[key]);
      else
        Object.defineProperty(previous, key, {
          value,
          enumerable: true,
          writable: true,
          configurable: true,
        });
    }
    return previous;
  }
  return next;
}
