import { FeatureResultSlots } from "@/game/features/featureSlots";
import { useEffect, useRef, useState } from "react";
import { PixelButton } from "./PixelButton";
import { commands } from "./commands";
import { useUi } from "./store";

export function ResultScreen() {
  const result = useUi((s) => s.result);
  const [retry, setRetry] = useState<"idle" | "busy" | "failed" | "saved">(
    "idle",
  );
  const busy = retry === "busy";
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    if (result) panel.current?.focus({ preventScroll: true });
  }, [result]);
  if (!result) return null;
  return (
    <div className="pointer-events-auto absolute inset-0 flex items-center justify-center bg-night/75 p-3">
      <section
        ref={panel}
        tabIndex={-1}
        aria-label="Run results"
        className="pixel-panel flex max-h-full w-full max-w-md flex-col gap-4 overflow-y-auto overscroll-contain p-4 sm:p-6 [&>*]:shrink-0"
      >
        <h2
          className={`font-pixel text-center text-3xl font-bold text-pixel-shadow ${result.status === "won" ? "text-ember" : "text-hp"}`}
        >
          {result.title}
        </h2>
        {result.eternal?.newRecord && (
          <p className="font-pixel text-center text-sm font-bold text-warning">
            {result.eternal.recordLabel ?? "New record"}
          </p>
        )}
        {result.cause && (
          <p className="text-center text-sm text-foreground">{result.cause}</p>
        )}
        <p className="text-center text-sm text-foreground">{result.epilogue}</p>
        {result.metaUnsaved && (
          <div className="grid gap-2">
            <p role="alert" className="text-center text-sm text-warning">
              {retry === "failed" && "Save failed. "}
              Unsaved progress may be lost if you leave. Check storage access
              and free space, then retry.
            </p>
            <PixelButton
              preserveFocus
              disabled={busy}
              onClick={async () => {
                setRetry("busy");
                setRetry((await commands.retryMeta()) ? "saved" : "failed");
              }}
            >
              {busy ? "Saving…" : "Retry saving progress"}
            </PixelButton>
          </div>
        )}
        {retry === "saved" && <output>Device progress saved.</output>}
        {result.advice && (
          <p className="text-center text-sm text-warning">
            Next run: {result.advice}
          </p>
        )}
        <dl className="pixel-panel-flat grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 px-4 py-3 text-sm">
          {result.stats.map((s) => (
            <div key={s.label} className="contents">
              <dt className="text-muted-foreground">{s.label}</dt>
              <dd className="font-pixel tabular-nums text-foreground">
                {s.value}
              </dd>
            </div>
          ))}
        </dl>
        {result.notes.length > 0 && (
          <p className="text-center text-xs text-frost">
            Camp notes (all runs): {result.notes.join(", ")}
          </p>
        )}
        <div className="flex items-center gap-3">
          <PixelButton
            disabled={busy}
            onClick={() => commands.restart()}
            className="flex-1 py-3"
          >
            {result.mode === "eternal"
              ? "Play Eternal again"
              : "Start a new Adventure"}
          </PixelButton>
          <PixelButton
            variant="ghost"
            disabled={busy}
            onClick={() => commands.toTitle()}
            className="flex-1 py-3"
          >
            Return to title
          </PixelButton>
          <FeatureResultSlots />
        </div>
      </section>
    </div>
  );
}
