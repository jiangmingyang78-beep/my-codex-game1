import { useId, useLayoutEffect, useRef, useState } from "react";
import {
  type DiagnosticReport,
  diagnosticMarkdown,
  issueUrl,
} from "../diagnostics/report";
import { PixelButton } from "./PixelButton";

/** Shown when a run or the game scene fails to start; always offers a way back. */
export function ErrorScreen({
  report,
  onBack,
}: {
  report: DiagnosticReport;
  onBack: () => void;
}) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "manual">(
    "idle",
  );
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    const panel = dialog.current;
    if (!panel) return;
    panel.showModal();
    heading.current?.focus({ preventScroll: true });
    return () => panel.close();
  }, []);
  const markdown = diagnosticMarkdown(report);
  async function copyReport() {
    try {
      await navigator.clipboard.writeText(markdown);
      setCopyState("copied");
    } catch {
      setCopyState("manual");
    }
  }
  return (
    <dialog
      ref={dialog}
      data-ocid="game.error_state"
      aria-labelledby={titleId}
      onCancel={(event) => event.preventDefault()}
      onKeyDown={(event) => event.stopPropagation()}
      className="pointer-events-auto fixed inset-0 m-auto max-h-[calc(100dvh_-_1.5rem)] w-[calc(100%_-_1.5rem)] max-w-md overflow-auto border-0 bg-transparent p-0 shadow-none backdrop:bg-night/85"
    >
      <section
        aria-label="Game error"
        className="pixel-panel flex max-h-full w-full max-w-md flex-col gap-4 overflow-auto p-6"
      >
        <h2
          ref={heading}
          id={titleId}
          tabIndex={-1}
          className="font-pixel text-center text-2xl font-bold text-hp text-pixel-shadow"
        >
          The game cannot continue
        </h2>
        <p role="alert" className="whitespace-pre-wrap text-sm text-foreground">
          {report.message}
        </p>
        <a
          className="pixel-btn px-4 py-2 text-center text-sm"
          href={issueUrl(report)}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open a GitHub issue
        </a>
        <PixelButton
          onClick={() => void copyReport()}
          variant="ghost"
          preserveFocus
        >
          Copy AI diagnostics
        </PixelButton>
        {copyState === "copied" && <output>Full diagnostics copied.</output>}
        {copyState === "manual" && (
          <div className="space-y-2">
            <output id="diagnostics-copy-help" className="block text-sm">
              Automatic copy is unavailable. Copy the report below manually.
            </output>
            <textarea
              aria-label="Full diagnostic report for manual copying"
              aria-describedby="diagnostics-copy-help"
              className="min-h-28 w-full bg-night p-2 text-sm text-foreground"
              value={markdown}
              readOnly
              onFocus={(event) => event.currentTarget.select()}
            />
          </div>
        )}
        <PixelButton
          data-ocid="game.back_to_title_button"
          onClick={onBack}
          className="py-3"
        >
          Return to title
        </PixelButton>
      </section>
    </dialog>
  );
}
