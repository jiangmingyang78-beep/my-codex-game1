import { useId, useLayoutEffect, useRef } from "react";
import { PixelButton } from "./PixelButton";

export function NewAdventureConfirmation({
  locked,
  keep,
  start,
}: {
  locked: boolean;
  keep: () => void;
  start: () => void;
}) {
  const summary = useId();
  const actions = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    actions.current?.querySelector("button")?.focus({ preventScroll: true });
  }, []);
  return (
    <div className="pixel-panel-flat space-y-2 px-3 py-2 text-xs">
      <p id={summary} className="block text-warning">
        A new run will replace your current Adventure save when it saves. Export
        the existing save first if you want to keep it.
      </p>
      <div ref={actions} className="flex flex-wrap gap-2">
        <PixelButton
          variant="ghost"
          aria-describedby={summary}
          aria-keyshortcuts="Escape"
          onClick={keep}
        >
          Keep current save
        </PixelButton>
        <PixelButton
          disabled={locked}
          aria-describedby={summary}
          onClick={start}
        >
          Start new run
        </PixelButton>
      </div>
    </div>
  );
}
