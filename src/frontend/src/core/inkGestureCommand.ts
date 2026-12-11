import { isRecord } from "./saveMigration";

export type InkGesture = "slash" | "circle" | "seal";
export interface InkTile {
  x: number;
  y: number;
}

export type InkGestureCommand = { type: "INK_GESTURE_CAST" } & (
  | { gestureType: "slash"; start: InkTile; end: InkTile }
  | { gestureType: "circle" | "seal"; center: InkTile }
);

function isInkTile(value: unknown): value is InkTile {
  return (
    isRecord(value) &&
    Number.isSafeInteger(value.x) &&
    Number.isSafeInteger(value.y)
  );
}

export function isInkGestureCommand(
  value: unknown,
): value is InkGestureCommand {
  if (!isRecord(value) || value.type !== "INK_GESTURE_CAST") return false;
  if (value.gestureType === "slash")
    return isInkTile(value.start) && isInkTile(value.end);
  return (
    (value.gestureType === "circle" || value.gestureType === "seal") &&
    isInkTile(value.center)
  );
}
