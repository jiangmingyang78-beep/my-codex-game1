import { Download, ScrollText } from "lucide-react";
import { useSyncExternalStore } from "react";
import {
  downloadSealedInkScroll,
  hasSealedInkScroll,
  saveCurrentInkScroll,
  subscribeInkScroll,
} from "./InkScrollExport";

const control =
  "pointer-events-auto inline-flex min-h-6 min-w-6 items-center justify-center rounded border border-amber-500/40 px-1 text-amber-200 hover:bg-amber-900/60 focus-visible:ring-1 focus-visible:ring-amber-200";

export function InkScrollControls() {
  const sealed = useSyncExternalStore(
    subscribeInkScroll,
    hasSealedInkScroll,
    () => false,
  );
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        className={control}
        title="Save scene as scroll"
        aria-label="Save scene as scroll"
        onClick={saveCurrentInkScroll}
      >
        <ScrollText aria-hidden="true" size={13} />
      </button>
      {sealed && (
        <button
          type="button"
          className={control}
          title="Download sealed scroll"
          aria-label="Download sealed scroll"
          onClick={downloadSealedInkScroll}
        >
          <Download aria-hidden="true" size={13} />
        </button>
      )}
    </div>
  );
}
