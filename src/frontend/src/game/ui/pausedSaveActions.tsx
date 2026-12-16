import { House, Save } from "lucide-react";
import { useState } from "react";
import { PixelButton } from "./PixelButton";
import { commands } from "./commands";
import { saveFromPause } from "./manualSaveFeedback";

type SaveFeedback = "saving" | { message: string } | null;
export function usePausedSave(eternal: boolean) {
  const [feedback, setFeedback] = useState<SaveFeedback>(null);
  const [leaving, setLeaving] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const busy = feedback === "saving" || leaving;

  async function save() {
    setFeedback("saving");
    const { ok, message } = await saveFromPause(commands.save);
    setFeedback({ message });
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
      <output className="block text-center text-xs empty:sr-only">
        {feedback === "saving" ? "" : feedback?.message}
      </output>
    </>
  );

  const titleAction = (
    <>
      <PixelButton
        variant="ghost"
        preserveFocus
        onClick={() => {
          if (!busy) void leave();
        }}
        disabled={busy && !leaving}
        aria-disabled={leaving || undefined}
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
