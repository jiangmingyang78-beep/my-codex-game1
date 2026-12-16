import { type RefObject, useRef, useState } from "react";
import { legacyOptions, woodlandLegacyDawnsNeeded } from "../sim/legacy";
import type { ForestState } from "../sim/state";
import { geography } from "../sim/waterState";
import { saveConflict } from "./forestCheckpoint";
import type { ForestSession } from "./session";

export function LegacyDialog({
  state,
  session,
  dialog,
}: {
  state: ForestState;
  session: ForestSession;
  dialog: RefObject<HTMLDialogElement | null>;
}) {
  const options = legacyOptions(state);
  const woodlandDawns = woodlandLegacyDawnsNeeded(state);
  const keepCurrent = useRef<HTMLButtonElement>(null);
  const [kind, setKind] = useState("");
  const [note, setNote] = useState("");
  const [failed, setFailed] = useState(false);
  const stale = failed && session.getSnapshot().status === saveConflict;
  const current = options.find(({ id }) => id === kind) ?? options[0];
  return (
    <>
      {current ? (
        <button
          type="button"
          onClick={() => {
            setKind(current.id);
            setNote("");
            setFailed(false);
            dialog.current?.showModal();
            keepCurrent.current?.focus();
          }}
        >
          Leave a landmark and start the next expedition
        </button>
      ) : !state.water.chamber.visit ? (
        <details className="forest-guide">
          <summary>Expedition legacy</summary>
          <p>
            {state.day < geography.inheritDay
              ? `Choose a landmark from Day ${geography.inheritDay}.`
              : "No landmark is ready to pass on."}{" "}
            Weave a reed nursery, grow wild fruit, or restore the North Slope
            woodland.
          </p>
          {state.day >= geography.inheritDay && woodlandDawns > 0 && (
            <p>
              North Slope woodland: at least {woodlandDawns} more{" "}
              {woodlandDawns === 1 ? "dawn" : "dawns"} without deer grazing.
            </p>
          )}
        </details>
      ) : null}
      <dialog
        ref={dialog}
        aria-labelledby="forest-legacy-title"
        aria-describedby="forest-legacy-impact"
      >
        {current && (
          <>
            <h2 id="forest-legacy-title">
              What should the next expedition inherit?
            </h2>
            <p id="forest-legacy-impact">
              This replaces your current expedition. Only the landmark and field
              map carry over. The next expedition starts on Day 1.
            </p>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (session.inherit(current.id, note)) dialog.current?.close();
                else setFailed(true);
              }}
            >
              <label>
                Landmark
                <select
                  value={current.id}
                  onChange={(event) => setKind(event.target.value)}
                >
                  {options.map(({ id, label }) => (
                    <option key={id} value={id}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Field map
                <select
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                >
                  <option value="">Draw a map of the landmark</option>
                  {Object.entries(state.water.notes).map(([id, item]) => (
                    <option key={id} value={id}>
                      Day {item.day} · {item.label}
                    </option>
                  ))}
                </select>
              </label>
              <p>{current.hint}</p>
              {failed && (
                <p role="alert">
                  {stale
                    ? saveConflict
                    : "The new expedition could not be saved. You can retry or keep playing."}
                </p>
              )}
              <button
                type="button"
                ref={keepCurrent}
                onClick={() => dialog.current?.close()}
              >
                Keep current expedition
              </button>
              <button type="submit" disabled={stale}>
                Start new expedition with legacy
              </button>
            </form>
          </>
        )}
      </dialog>
    </>
  );
}
