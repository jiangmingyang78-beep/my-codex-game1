import { useId, useLayoutEffect, useRef, useState } from "react";
import { PixelButton } from "./PixelButton";

export function PauseSurvivalLink({
  eternal,
  busy,
  save,
}: {
  eternal: boolean;
  busy: boolean;
  save: () => Promise<boolean>;
}) {
  const [confirming, setConfirming] = useState(false);
  const description = useId();
  const actions = useRef<HTMLDivElement>(null);
  const touched = useRef(false);
  useLayoutEffect(() => {
    if (touched.current)
      actions.current
        ?.querySelector<HTMLButtonElement>(
          confirming ? "[data-keep-run]" : "[data-go-survival]",
        )
        ?.focus({ preventScroll: true });
  }, [confirming]);

  const navigate = () => window.location.assign("./survival.html");
  return (
    <div ref={actions}>
      {confirming ? (
        <fieldset
          aria-label="Leave this Eternal run?"
          className="pixel-panel-flat space-y-2 px-2 py-2 text-xs"
        >
          <p id={description} className="text-warning">
            This Eternal run will end without saving.
          </p>
          <PixelButton
            variant="ghost"
            className="w-full"
            data-keep-run=""
            aria-keyshortcuts="Escape"
            aria-describedby={description}
            onClick={() => setConfirming(false)}
          >
            Keep this run
          </PixelButton>
          <PixelButton variant="ghost" className="w-full" onClick={navigate}>
            Leave for Survival
          </PixelButton>
        </fieldset>
      ) : (
        <PixelButton
          variant="ghost"
          className="w-full"
          data-go-survival=""
          disabled={busy}
          onClick={async () => {
            if (eternal) {
              touched.current = true;
              setConfirming(true);
            } else if (await save()) navigate();
          }}
        >
          Go to Survival Mode
        </PixelButton>
      )}
    </div>
  );
}
