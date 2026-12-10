import { type Point, height, width } from "./state";

export const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const integer = (
  value: unknown,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
): value is number =>
  typeof value === "number" &&
  Number.isSafeInteger(value) &&
  value >= min &&
  value <= max;

export const point = (value: unknown): value is Point =>
  record(value) &&
  integer(value.x, 1, width - 2) &&
  integer(value.y, 1, height - 2);
