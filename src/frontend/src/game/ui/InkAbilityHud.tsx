import type { InkHudState } from "@/systems/ink/inkWorldSim";
import { memo } from "react";

interface InkAbilityHudProps {
  ink: InkHudState;
}

const STAGE_ACCENTS = [
  "text-muted-foreground",
  "text-emerald-300",
  "text-sky-300",
  "text-amber-300",
  "text-red-400",
] as const;

export const InkAbilityHud = memo(function InkAbilityHud({
  ink,
}: InkAbilityHudProps) {
  const cd = Math.ceil(ink.reshapeCooldownSec);
  return (
    <div
      data-hud-ink
      className="pixel-panel-flat flex flex-col gap-1 px-2.5 py-1.5 text-[11px] leading-tight"
    >
      <div className="flex items-center justify-between gap-2">
        <span className={`font-pixel ${STAGE_ACCENTS[ink.stage]}`}>
          {ink.stage} · {ink.name}
        </span>
        {ink.sealActive && (
          <span className="rounded bg-red-700/80 px-1 py-0.5 text-[10px] font-semibold text-amber-100">
            Cinnabar Seal
          </span>
        )}
      </div>

      {ink.stage === 4 && ink.polarity && (
        <p className="text-foreground">
          {ink.polarity === "PAPER_WHITE"
            ? "Paper · Faster movement · Soul Drain"
            : "Ink · Slower movement"}
          {ink.riftAvailable && " · Rift Ready"}
        </p>
      )}

      {(ink.erosionSec > 0 || ink.backlashSec > 0 || ink.maxHpPenalty > 0) && (
        <p className="text-warning">
          {ink.backlashSec > 0 && `Backlash ${ink.backlashSec.toFixed(1)}s `}
          {ink.erosionSec > 0 && `Erosion ${Math.ceil(ink.erosionSec)}s `}
          {ink.maxHpPenalty > 0 && `HP Cap -${ink.maxHpPenalty}`}
        </p>
      )}

      <p className="text-[10px] text-muted-foreground">
        [C] Shift Ink [V] Restore Color [Z] Seal [X] Reshape
        {cd > 0 ? `(${cd}s)` : ""} {ink.stage === 4 ? "[R] Invert" : ""}
      </p>
    </div>
  );
});
