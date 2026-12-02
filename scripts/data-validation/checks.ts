import {
  type Check,
  invalid,
  number,
  record,
  string,
} from "@/core/schemaChecks";

export const rgb = number(0, 0xffffff, true);
export const hex: Check = (value, path) => {
  if (typeof value !== "string" || !/^#[0-9a-f]{6}$/i.test(value))
    invalid(path, "expected a six-digit hex color");
};

export function tuple(...checks: Check[]): Check {
  return (value, path) => {
    if (!Array.isArray(value) || value.length !== checks.length)
      invalid(path, `expected ${checks.length} entries`);
    checks.forEach((check, i) => check(value[i], `${path}[${i}]`));
  };
}

export function entryList(value: unknown, path: string, min = 0): unknown[] {
  if (!Array.isArray(value) || value.length < min)
    invalid(path, `expected an array with at least ${min} entries`);
  return value;
}

export function idIn(ids: { has(id: string): boolean }): Check {
  return (value, path) => {
    if (typeof value !== "string" || !ids.has(value))
      invalid(path, `unknown reference ${JSON.stringify(value)}`);
  };
}

export function keyed(
  value: unknown,
  path: string,
  checkKey: Check,
  checkValue: Check,
) {
  for (const [key, entry] of Object.entries(record(value, path))) {
    const field = `${path}.${key}`;
    checkKey(key, field);
    checkValue(entry, field);
  }
}

export function pixelRows(value: unknown, path: string): string[] {
  string(value, path);
  return String(value).trim().split(/\s+/);
}

export function paletteInk(value: unknown, path: string): string {
  const palette = record(value, path);
  for (const [symbol, color] of Object.entries(palette)) {
    if (symbol.length !== 1 || symbol === "." || /\s/.test(symbol))
      invalid(`${path}.${symbol}`, "expected one visible palette symbol");
    hex(color, `${path}.${symbol}`);
  }
  return Object.keys(palette).join("");
}

export function pixels(
  rows: string[],
  ink: string,
  path: string,
  size?: { width: number; height: number; exactWidth?: boolean },
) {
  if (size && rows.length > size.height)
    invalid(path, `pattern exceeds ${size.height} rows`);
  rows.forEach((row, i) => {
    const field = `${path}[${i}]`;
    if (
      size &&
      (row.length > size.width ||
        (size.exactWidth && row.length !== size.width))
    )
      invalid(field, `invalid row width for ${size.width}-pixel canvas`);
    for (const pixel of row)
      if (pixel !== "." && !ink.includes(pixel))
        invalid(field, `unknown palette symbol ${JSON.stringify(pixel)}`);
  });
}
