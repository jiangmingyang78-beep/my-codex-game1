import {
  MAX_IMPORT_BYTES,
  exportRunSave,
  getBrowserStorage,
  getSystems,
  importRunSave,
} from "@/core";
import { type ChangeEvent, useLayoutEffect, useRef, useState } from "react";
import { withRunSaveLock } from "../session/runSaveLock";
import { PixelButton } from "./PixelButton";
import { refreshTitleInfo } from "./titleInfo";

interface PendingImport {
  name: string;
  json: string;
  savedAt: number | null;
}

function failureMessage(reason: string): string {
  switch (reason) {
    case "stale_tab":
      return "The Adventure save changed in another tab. Select the file again to review the replacement.";
    case "future_version":
      return "This Adventure save requires a newer version of the game.";
    case "save_scope":
      return "This Adventure save belongs to a different playtest generation or build.";
    case "too_large":
      return "The save file exceeds the 512 KB limit.";
    case "storage_unavailable":
    case "storage_error":
      return "Could not safely access the Adventure save.";
    case "empty":
      return "There is no Adventure save to export.";
    default:
      return "This file does not contain a valid Adventure save.";
  }
}

export function PortableSaveControls({
  hasSave,
  savedAt,
}: {
  hasSave: boolean;
  savedAt: number | null;
}) {
  const input = useRef<HTMLInputElement>(null);
  const observed = useRef<number | null>(null);
  const [pending, setPending] = useState<PendingImport | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{
    text: string;
    warning?: boolean;
  } | null>(null);

  const panel = useRef<HTMLFieldSetElement>(null);
  const restoreImportFocus = useRef(false);

  useLayoutEffect(() => {
    if (pending) {
      panel.current
        ?.querySelector<HTMLButtonElement>("[data-import-cancel]")
        ?.focus();
    } else if (restoreImportFocus.current) {
      restoreImportFocus.current = false;
      panel.current
        ?.querySelector<HTMLButtonElement>("[data-import-trigger]")
        ?.focus();
    }
  }, [pending]);

  function fail(text: string) {
    setMessage({ text, warning: true });
  }

  function downloadSave() {
    const result = exportRunSave(getBrowserStorage());
    if (typeof result !== "string") {
      fail(failureMessage(result.reason));
      refreshTitleInfo();
      return;
    }
    const url = URL.createObjectURL(
      new Blob([result], { type: "application/json" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "emberwood-adventure-save.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setMessage({ text: "Adventure save exported." });
  }

  async function selectFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    const selectedAgainst = observed.current;
    if (file.size > MAX_IMPORT_BYTES) {
      fail(failureMessage("too_large"));
      return;
    }
    setBusy(true);
    try {
      setPending({
        name: file.name,
        json: await file.text(),
        savedAt: selectedAgainst,
      });
    } catch {
      fail("Could not read the save file.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmImport() {
    if (!pending) return;
    setBusy(true);
    try {
      const result = await withRunSaveLock(
        getBrowserStorage(),
        (storage, committed) =>
          importRunSave(
            storage,
            pending.json,
            getSystems(),
            pending.savedAt,
            committed,
          ),
      );
      if (result.ok) {
        setMessage({ text: "Adventure save imported. Select Continue Game." });
      } else {
        restoreImportFocus.current = true;
        fail(failureMessage(result.reason));
      }
    } catch {
      restoreImportFocus.current = true;
      fail(failureMessage("storage_error"));
    } finally {
      setPending(null);
      setBusy(false);
      refreshTitleInfo();
    }
  }

  return (
    <fieldset ref={panel} className="min-w-0 space-y-2">
      <legend className="sr-only">Adventure save files</legend>
      <div className="grid grid-cols-2 gap-2">
        <PixelButton
          variant="ghost"
          disabled={!hasSave || busy}
          onClick={downloadSave}
        >
          Export Save
        </PixelButton>
        <PixelButton
          variant="ghost"
          disabled={busy || pending !== null}
          data-import-trigger=""
          onClick={() => {
            observed.current = savedAt;
            setMessage(null);
            input.current?.click();
          }}
        >
          Import Save
        </PixelButton>
        <input
          ref={input}
          type="file"
          accept=".json,application/json"
          aria-label="Adventure save JSON"
          onChange={selectFile}
          hidden
        />
      </div>
      {pending && (
        <div className="pixel-panel-flat space-y-2 px-3 py-2 text-xs">
          <p className="break-all font-bold text-frost">{pending.name}</p>
          <p>
            {pending.savedAt === null
              ? "Import this file into the Adventure save slot?"
              : "Replace the current Adventure save with this file?"}
          </p>
          <div className="flex flex-wrap gap-2">
            <PixelButton onClick={confirmImport} disabled={busy}>
              {pending.savedAt === null ? "Confirm Import" : "Replace Save"}
            </PixelButton>
            <PixelButton
              variant="ghost"
              data-import-cancel=""
              onClick={() => {
                restoreImportFocus.current = true;
                setPending(null);
              }}
              disabled={busy}
            >
              Cancel
            </PixelButton>
          </div>
        </div>
      )}
      {message && (
        <output
          className={`block text-xs ${message.warning ? "text-warning" : "text-frost"}`}
        >
          {message.text}
        </output>
      )}
    </fieldset>
  );
}
