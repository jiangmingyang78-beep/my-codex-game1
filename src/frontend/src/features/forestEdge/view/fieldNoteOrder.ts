import type { FieldNote } from "../sim/waterState";

type Notes = Record<string, FieldNote>;

function sameChronology(
  notes: Notes,
  keys: readonly string[],
  earlier: Notes,
  earlierKeys: readonly string[],
) {
  if (keys.length !== earlierKeys.length) return false;
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    if (key !== earlierKeys[i]) return false;
    const current = notes[key];
    const saved = earlier[key];
    if (current.day !== saved.day || current.minute !== saved.minute)
      return false;
  }
  return true;
}

export function makeFieldNoteOrder() {
  let previous: Notes | undefined;
  let previousKeys: string[] = [];
  let ordered: readonly string[] = [];
  return (notes: Notes) => {
    if (notes === previous) return ordered;
    const keys = Object.keys(notes);
    // Walking publishes a detached copy. Only key order or time can change sorting.
    if (!previous || !sameChronology(notes, keys, previous, previousKeys))
      ordered = [...keys].sort(
        (a, b) =>
          notes[b].day - notes[a].day || notes[b].minute - notes[a].minute,
      );
    previous = notes;
    previousKeys = keys;
    return ordered;
  };
}
