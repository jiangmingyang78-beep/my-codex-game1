import { invalid, record } from "../schemaChecks";

type Row = Record<string, unknown>;
const patchKeys = ["$append", "$remove"] as const;

function isObject(value: unknown): value is Row {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function equal(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) && Array.isArray(b))
    return a.length === b.length && a.every((entry, i) => equal(entry, b[i]));
  return (
    isObject(a) &&
    isObject(b) &&
    Object.keys(a).length === Object.keys(b).length &&
    Object.keys(a).every(
      (key) => Object.hasOwn(b, key) && equal(a[key], b[key]),
    )
  );
}

function removes(selector: unknown, entry: unknown): boolean {
  if (equal(selector, entry)) return true;
  if (!isObject(entry)) return false;
  if (typeof selector === "string")
    return selector === entry.id || selector === entry.itemId;
  if (!isObject(selector)) return false;
  const keys = Object.keys(selector);
  return (
    keys.length === 1 &&
    (keys[0] === "id" || keys[0] === "itemId") &&
    Object.hasOwn(entry, keys[0]) &&
    equal(selector[keys[0]], entry[keys[0]])
  );
}

export function mergeBlueprint(
  base: unknown,
  edit: unknown,
  path: string,
): unknown {
  if (!isObject(edit)) return structuredClone(edit);
  if (patchKeys.some((key) => Object.hasOwn(edit, key))) {
    if (!Array.isArray(base))
      invalid(path, "array patch requires an inherited array");
    for (const [key, value] of Object.entries(edit)) {
      if (key !== "$append" && key !== "$remove")
        invalid(`${path}.${key}`, "unknown array patch directive");
      if (!Array.isArray(value)) invalid(`${path}.${key}`, "expected an array");
    }
    const remove = (edit.$remove ?? []) as unknown[];
    const append = (edit.$append ?? []) as unknown[];
    return structuredClone([
      ...base.filter(
        (entry) => !remove.some((selector) => removes(selector, entry)),
      ),
      ...append,
    ]);
  }
  const fields = isObject(base) ? base : {};
  return Object.fromEntries([
    ...Object.entries(structuredClone(fields)),
    ...Object.entries(edit).map(([key, value]) => [
      key,
      mergeBlueprint(
        Object.hasOwn(fields, key) ? fields[key] : undefined,
        value,
        `${path}.${key}`,
      ),
    ]),
  ]);
}

/** Materialize a named table once. Object fields merge, arrays replace unless patched. */
export function resolveBlueprints(
  rows: readonly unknown[],
  path: string,
  key = "id",
): Row[] {
  const sources = new Map<string, { row: Row; path: string }>();
  for (const [i, value] of rows.entries()) {
    const field = `${path}[${i}]`;
    const row = record(value, field);
    const id = row[key];
    if (typeof id !== "string" || !id.trim())
      invalid(`${field}.${key}`, "expected a nonempty string");
    if (sources.has(id)) invalid(`${field}.${key}`, `duplicate id ${id}`);
    sources.set(id, { row, path: field });
  }

  const resolved = new Map<string, Row>();
  for (const start of sources.keys()) {
    const chain: string[] = [];
    const active = new Set<string>();
    let id = start;
    while (!resolved.has(id)) {
      const source = sources.get(id);
      const trace = () => [...chain, id].join(" -> ");
      if (!source)
        invalid(
          `${sources.get(chain.at(-1)!)!.path}.extends`,
          `missing blueprint: ${trace()}`,
        );
      if (active.has(id))
        invalid(
          `${sources.get(chain.at(-1)!)!.path}.extends`,
          `blueprint cycle: ${trace()}`,
        );
      active.add(id);
      chain.push(id);
      if (!Object.hasOwn(source.row, "extends")) break;
      const parent = source.row.extends;
      if (typeof parent !== "string" || !parent.trim())
        invalid(
          `${source.path}.extends`,
          `expected a base ID (${chain.join(" -> ")})`,
        );
      id = parent;
    }

    for (const child of chain.reverse()) {
      const source = sources.get(child)!;
      const { extends: parent, ...overrides } = source.row;
      const field = source.path;
      const base =
        typeof parent === "string" ? resolved.get(parent) : undefined;
      resolved.set(child, mergeBlueprint(base, overrides, field) as Row);
    }
  }
  // Each returned row has its own nested values, even if siblings share a parent.
  return [...sources.keys()].map((id) => resolved.get(id)!);
}
