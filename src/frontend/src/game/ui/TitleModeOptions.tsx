import { PixelButton } from "./PixelButton";

export function TitleModeOptions({
  hasSave,
  crossModeUnlockCount,
  crossModeUnlockTotal,
  onAdventure,
  pending = false,
}: {
  hasSave: boolean;
  crossModeUnlockCount: number;
  crossModeUnlockTotal: number;
  onAdventure: () => void;
  pending?: boolean;
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <PixelButton
        data-ocid="title.adventure_button"
        disabled={pending}
        onClick={onAdventure}
        className="flex flex-col items-center justify-center gap-0.5 py-3 text-base"
      >
        <span>{pending ? "Loading Adventure…" : "Adventure Mode"}</span>
        <span className="text-xs font-normal">
          {hasSave
            ? "Continue a saved game · Explore the snowy woods"
            : "Explore the snowy woods · Light the beacon"}
        </span>
      </PixelButton>
      <PixelButton
        variant="ghost"
        data-ocid="title.survival_button"
        onClick={() => window.location.assign("./survival.html")}
        className="flex flex-col items-center justify-center gap-0.5 py-3 text-base"
      >
        <span>Survival Mode</span>
        <span className="text-xs font-normal text-frost">
          Sandbox camp · Cross-mode unlocks {crossModeUnlockCount}/
          {crossModeUnlockTotal}
        </span>
      </PixelButton>
      <a
        className="pixel-btn-ghost col-span-2 flex flex-col items-center justify-center gap-0.5 px-4 py-3 text-base"
        href="./forest-edge.html"
      >
        <span>Forest Edge</span>
        <span className="text-xs font-normal text-frost">
          Shape the shelterbelt · Follow the wind and wildlife
        </span>
      </a>
    </div>
  );
}
