import { type RefObject, useState } from "react";
import { legacyOptions } from "../sim/legacy";
import type { ForestState } from "../sim/state";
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
  const [kind, setKind] = useState("");
  const [note, setNote] = useState("");
  const [failed, setFailed] = useState(false);
  const current = options.find(({ id }) => id === kind) ?? options[0];
  return (
    <>
      {current && (
        <button
          type="button"
          onClick={() => {
            setKind(current.id);
            setNote("");
            setFailed(false);
            dialog.current?.showModal();
          }}
        >
          Leave a landmark and start the next expedition
        </button>
      )}
      <dialog ref={dialog} aria-labelledby="forest-legacy-title">
        {current && (
          <>
            <h2 id="forest-legacy-title">
              What should the next expedition inherit?
            </h2>
            <p>
              The next expedition starts on day 1 with one landmark and one
              field map.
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
                  The new expedition could not be saved. You can retry or keep
                  playing.
                </p>
              )}
              <button type="button" onClick={() => dialog.current?.close()}>
                Keep current expedition
              </button>
              <button type="submit">Start new expedition with legacy</button>
            </form>
          </>
        )}
      </dialog>
    </>
  );
}
