import type { StepRequest } from "./types";
export type Input = NonNullable<StepRequest["input"]>;
export const quantizeAxis = (v = 0) =>
  Number.isFinite(v) ? Math.round(Math.min(1, Math.max(-1, v)) * 127) || 0 : 0;
export const packMove = (x: number, y: number) => (x + 127) * 255 + y + 127;
export const unpackX = (packed: number) =>
  (Math.floor(packed / 255) - 127) / 127;
export const unpackY = (packed: number) => ((packed % 255) - 127) / 127;
