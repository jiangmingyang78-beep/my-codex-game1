import { useState } from "react";
import { noteIsOld } from "../sim/fieldNotes";
import type { ForestState, Point } from "../sim/state";
import { makeFieldNoteOrder } from "./fieldNoteOrder";
import type { ForestSession } from "./session";
import { timeOfDay } from "./timeOfDay";

export function ForestFieldNotes({
  state,
  session,
  isDestination,
}: {
  state: ForestState;
  session: ForestSession;
  isDestination: (point: Point) => boolean;
}) {
  const [orderNotes] = useState(makeFieldNoteOrder);
  const { notes } = state.water;
  const keys = orderNotes(notes);
  const legacy = state.water.legacy;
  return (
    <>
      {legacy && (
        <button
          className="forest-old-map"
          type="button"
          aria-pressed={isDestination(legacy.note.at)}
          onClick={() => session.go(legacy.note.at)}
        >
          Inherited field map · Day {legacy.note.day},{" "}
          {timeOfDay(legacy.note.minute)}
          <small>{legacy.note.label}</small>
        </button>
      )}
      {keys.length > 0 && (
        <details className="forest-guide">
          <summary>Hand-drawn maps</summary>
          <nav className="forest-landmarks" aria-label="Walk to a field note">
            {keys.map((id) => {
              const note = notes[id];
              const old = noteIsOld(state, note);
              return (
                <button
                  type="button"
                  key={id}
                  className={old ? "forest-old-map" : undefined}
                  aria-pressed={isDestination(note.at)}
                  onClick={() => session.go(note.at)}
                >
                  {note.label}
                  <small>
                    Day {note.day}, {timeOfDay(note.minute)}
                    {old && " · May be out of date"}
                  </small>
                </button>
              );
            })}
          </nav>
        </details>
      )}
    </>
  );
}
