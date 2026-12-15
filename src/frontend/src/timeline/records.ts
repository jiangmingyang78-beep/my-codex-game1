// JSON boundaries accept only plain records. Narrow once, then check exact keys.
export function record(
  value: unknown,
): asserts value is Record<string, unknown> {
  if (
    !value ||
    typeof value !== "object" ||
    Array.isArray(value) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(value))
  )
    throw new Error("invalid record");
}
export function keys(value: object, allowed: string) {
  const names = allowed.split(" ");
  if (Object.keys(value).some((k) => !names.includes(k)))
    throw new Error("unexpected field");
}
export function fields(
  value: unknown,
  allowed: string,
): asserts value is Record<string, unknown> {
  record(value);
  keys(value, allowed);
}
export function id(value: unknown): asserts value is string {
  if (
    typeof value !== "string" ||
    !/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,95}$/.test(value)
  )
    throw new Error("invalid id");
}
export function integer(
  value: unknown,
  min = 1,
  max = Number.MAX_SAFE_INTEGER,
): asserts value is number {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < min ||
    value > max
  )
    throw new Error("integer out of range");
}

// Property order is immaterial for restored JSON.
export function sameData(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (
    !a ||
    !b ||
    typeof a !== "object" ||
    typeof b !== "object" ||
    Array.isArray(a) !== Array.isArray(b)
  )
    return false;
  if (Array.isArray(a) && Array.isArray(b) && a.length !== b.length)
    return false;
  const entries = Object.entries(a);
  return (
    entries.length === Object.keys(b).length &&
    entries.every(
      ([key, value]) =>
        Object.hasOwn(b, key) && sameData(value, Reflect.get(b, key)),
    )
  );
}

// Copy validated JSON before freezing it. Do not retain or freeze caller-owned objects.
export function immutable<T>(value: T): T {
  if (value === null || typeof value !== "object") return value;
  const copy = Array.isArray(value)
    ? value.map(immutable)
    : Object.fromEntries(
        Object.entries(value).map(([k, v]) => [k, immutable(v)]),
      );
  return Object.freeze(copy) as T;
}
