import type { ForestState, Point } from "./state";
import type { FieldNote } from "./waterState";

export function recordNote(
  state: ForestState,
  id: string,
  point: Point,
  label: string,
) {
  state.water.notes[id] = {
    at: { x: point.x, y: point.y },
    label,
    day: state.day,
    minute: state.minute,
  };
}

export function noteIsOld(state: ForestState, note: FieldNote) {
  return note.day !== state.day || state.minute - note.minute > 180;
}
