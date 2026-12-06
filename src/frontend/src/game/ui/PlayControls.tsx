import { House, Save } from "lucide-react";
import { useState } from "react";
import { PixelButton } from "./PixelButton";
import { commands } from "./commands";
import { useUi } from "./store";
import { setTouchPreference, useTouchControls } from "./touchPreference";

const summaryClass =
  "cursor-pointer py-2 font-semibold text-frost [@media(pointer:coarse)]:min-h-11";

export function AdventureJournal() {
  const journal = useUi((s) => s.journal);
  if (!journal) return null;
  return (
    <div className="pixel-panel-flat space-y-1 px-3 text-xs">
      <details>
        <summary className={summaryClass}>Inventory</summary>
        {journal.inventory.length === 0 && (
          <p className="pb-2">Nothing carried yet.</p>
        )}
        {journal.inventory.map((group) => (
          <section key={group.name} className="pb-2">
            <h3 className="font-semibold text-ember">{group.name}</h3>
            <dl className="grid grid-cols-[1fr_auto] gap-x-2">
              {group.items.map((item) => (
                <div key={item.id} className="contents">
                  <dt>{item.name}</dt>
                  <dd className="tabular-nums">{item.count}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </details>
      <details>
        <summary className={summaryClass}>Current region</summary>
        <h3 className="font-semibold text-ember">{journal.location.name}</h3>
        <p className="pb-2">{journal.location.description}</p>
        {journal.location.hazard && (
          <p className="pb-2 text-warning">{journal.location.hazard}</p>
        )}
      </details>
      <details>
        <summary className={summaryClass}>Adventure milestones</summary>
        <p className="pb-2">{journal.progress.current}</p>
        <ul className="space-y-1 pb-2">
          {journal.progress.milestones.map((step) => (
            <li
              key={step.label}
              className={step.done ? "text-success" : "text-foreground"}
            >
              {step.done ? "Done" : "Open"}: {step.label}
            </li>
          ))}
        </ul>
      </details>
      <details>
        <summary className={summaryClass}>
          Camp notes ({journal.notes.length})
        </summary>
        {journal.notes.length === 0 && (
          <p className="pb-2">No camp notes found yet.</p>
        )}
        {journal.notes.map((note) => (
          <details key={note.id} className="pb-2">
            <summary className={summaryClass}>{note.title}</summary>
            <p>{note.body}</p>
          </details>
        ))}
      </details>
    </div>
  );
}

type SaveFeedback = "idle" | "saving" | "saved" | "failed";
export function usePausedSave(eternal: boolean) {
  const [feedback, setFeedback] = useState<SaveFeedback>("idle");
  const [leaving, setLeaving] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const busy = feedback === "saving" || leaving;

  async function save() {
    setFeedback("saving");
    const ok = await commands.save();
    setFeedback(ok ? "saved" : "failed");
    if (ok) setBlocked(false);
    return ok;
  }

  async function leave(discard = false) {
    setLeaving(true);
    if (!(await commands.toTitle(discard))) {
      setBlocked(true);
      setLeaving(false);
    }
  }

  const saveAction = eternal ? null : (
    <>
      <PixelButton
        variant="ghost"
        onClick={save}
        disabled={busy}
        className="flex w-full items-center justify-center gap-2 py-2.5"
      >
        <Save size={16} />{" "}
        {feedback === "saving" ? "Saving progress" : "Save progress"}
      </PixelButton>
      <output className="block text-center text-xs empty:hidden">
        {feedback === "saved"
          ? "Progress saved."
          : feedback === "failed"
            ? "Progress could not be saved."
            : ""}
      </output>
    </>
  );

  const titleAction = (
    <>
      <PixelButton
        variant="ghost"
        onClick={() => leave()}
        disabled={busy}
        className="flex w-full items-center justify-center gap-2 py-2.5"
      >
        <House size={16} /> {leaving ? "Returning to title" : "Return to title"}
      </PixelButton>
      {blocked && (
        <div className="pixel-panel-flat space-y-2 px-2 py-2 text-xs">
          <output className="block text-warning">
            Could not save. You are still in this run.
          </output>
          <PixelButton
            variant="ghost"
            onClick={() => leave(true)}
            disabled={busy}
            className="w-full"
          >
            Leave without saving
          </PixelButton>
        </div>
      )}
    </>
  );

  return { save, busy, saveAction, titleAction };
}

const CONTROLS = [
  ["Move", "WASD / Arrow keys"],
  ["Interact or gather", "E"],
  ["Attack", "Space"],
  ["Dash", "Shift"],
  ["Use a quick-slot item", "Its number key"],
  ["Pause or resume", "Esc"],
] as const;

export function PlayControls() {
  const adventure = useUi((s) => Boolean(s.hud && !s.hud.eternal));
  const touch = useTouchControls();
  return (
    <details className="pixel-panel-flat px-3 text-xs">
      <summary className="cursor-pointer py-2 font-bold text-frost [@media(pointer:coarse)]:min-h-11">
        Controls
      </summary>
      {touch.enabled && (
        <p className="pb-2 text-frost">
          Touch: Hold the arrows to move. Tap Attack or hold it to keep
          swinging. Tap Dash.{" "}
          {adventure
            ? "Tap a world prompt to gather or interact, or a quick slot to use an item."
            : "Tap a quick slot to use an item."}
        </p>
      )}
      <div className="mb-2 grid grid-cols-2 gap-2">
        <label className="grid gap-1">
          Touch controls
          <select
            className="min-h-11 w-full border border-border bg-card px-1"
            value={touch.mode}
            onChange={(e) =>
              setTouchPreference({
                mode: e.target.value as typeof touch.mode,
              })
            }
          >
            <option value="auto">Automatic</option>
            <option value="on">Always on</option>
            <option value="off">Off</option>
          </select>
        </label>
        <label className="grid gap-1">
          Movement side
          <select
            className="min-h-11 w-full border border-border bg-card px-1"
            value={touch.movementSide}
            onChange={(e) =>
              setTouchPreference({
                movementSide: e.target.value as typeof touch.movementSide,
              })
            }
          >
            <option value="left">Left</option>
            <option value="right">Right</option>
          </select>
        </label>
      </div>
      <dl className="grid grid-cols-2 gap-x-2 gap-y-1 pb-2">
        {(adventure
          ? [...CONTROLS, ["Flare the torch", "F"], ["Dim the torch", "G"]]
          : CONTROLS
        ).map(([action, key]) => (
          <div key={action} className="contents">
            <dt>{action}</dt>
            <dd>
              <kbd>{key}</kbd>
            </dd>
          </div>
        ))}
      </dl>
      {adventure && (
        <p className="pb-2 text-muted-foreground">
          Press the same torch key again to return to normal light.
        </p>
      )}
    </details>
  );
}
