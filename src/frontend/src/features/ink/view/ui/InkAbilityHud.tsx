import { HUD_ENTITY } from "@/core/ecs/hudTraits";
import { INK_LIMITS } from "@/features/ink/sim/inkAbilityConfig";
import {
  type InkHudState,
  InkStatusTrait,
} from "@/features/ink/sim/inkStatusTrait";
import { useTrait } from "@/game/ui/useTrait";
import { memo, useEffect, useRef, useState } from "react";
import { InkScrollControls } from "./InkScrollControls";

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

export const InkAbilityHud = memo(function InkAbilityHud() {
  const ink = useTrait(HUD_ENTITY, InkStatusTrait);
  return ink && <InkReadout ink={ink} />;
});

function InkReadout({ ink }: InkAbilityHudProps) {
  const cd = Math.ceil(ink.reshapeCooldownSec);
  const paper = ink.polarity === "PAPER_WHITE";
  const prevStageRef = useRef(ink.stage);
  const prevPolRef = useRef(ink.polarity);
  const [stamp, setStamp] = useState<{ key: number; label: string } | null>(
    null,
  );

  useEffect(() => {
    let nextLabel = "";
    if (ink.stage > prevStageRef.current) {
      nextLabel = ink.stage === 4 ? "INK IV" : `SHIFT ${ink.stage}`;
    } else if (
      ink.stage === 4 &&
      ink.polarity &&
      prevPolRef.current &&
      ink.polarity !== prevPolRef.current
    ) {
      nextLabel = ink.polarity === "INK_BLACK" ? "INVERT" : "PAPER";
    }
    prevStageRef.current = ink.stage;
    prevPolRef.current = ink.polarity;
    if (!nextLabel) {
      setStamp(null);
      return;
    }
    setStamp({ key: Date.now(), label: nextLabel });
    const id = window.setTimeout(() => setStamp(null), 900);
    return () => window.clearTimeout(id);
  }, [ink.stage, ink.polarity]);

  return (
    <div
      className="relative text-[11px] leading-tight"
      data-hud-ink
      data-ink-shift-ready={ink.shiftReady}
    >
      <div className="hud-island pixel-panel-flat relative flex flex-col gap-1 px-2.5 py-1.5">
        <div
          data-hud-ink-heading
          className="flex items-center justify-between gap-2"
        >
          <span className={`font-pixel ${STAGE_ACCENTS[ink.stage]}`}>
            {ink.stage} · {ink.name}
          </span>
          <div className="flex items-center gap-1">
            <InkScrollControls />
            {ink.sealActive && (
              <span
                data-hud-ink-caption
                className="rounded bg-red-700/80 px-1 py-0.5 text-[10px] font-semibold text-amber-100"
              >
                <span>Cinnabar Seal</span> ·{" "}
                {ink.sealInside ? "Inside" : "Outside"}
              </span>
            )}
          </div>
        </div>

        {ink.stage === 4 && ink.polarity && (
          <p className="text-foreground">
            {paper ? "Paper" : "Ink"}
            {ink.sealActive ? " · Outside seal: " : " · "}
            {paper ? "Faster movement · Extra Soul Drain" : "Slower movement"}
            {ink.riftAvailable && " · Rift Ready"}
          </p>
        )}

        {(ink.erosionSec > 0 ||
          ink.backlashSec > 0 ||
          ink.maxHpPenalty > 0) && (
          <p className="text-warning">
            {ink.backlashSec > 0 && `Backlash ${ink.backlashSec.toFixed(1)}s `}
            {ink.erosionSec > 0 && `Erosion ${Math.ceil(ink.erosionSec)}s `}
            {ink.maxHpPenalty > 0 && `HP Cap -${ink.maxHpPenalty}`}
          </p>
        )}

        <p data-hud-ink-caption className="text-[10px] text-muted-foreground">
          [C] Shift Ink [V] Restore Color [Z] Seal [X] Reshape
          {ink.stage === 4 && " · [R] Invert"}
          {cd > 0 &&
            ` · ${ink.stage === 4 ? "Shared cooldown" : "Cooldown"} ${cd} s`}
        </p>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-2 bottom-0.5 h-px origin-left bg-amber-400 transition-transform motion-reduce:transition-none"
          style={{
            transform: `scaleX(${Math.min(1, cd / INK_LIMITS.reshapeCooldownSec)})`,
          }}
        />
      </div>
      {stamp && (
        <span
          key={stamp.key}
          data-hud-ink-caption
          aria-hidden="true"
          className="ink-hud-stamp pointer-events-none absolute right-1 top-0 z-10 border border-red-400 bg-red-800/90 px-1.5 py-0.5 font-pixel text-[9px] tracking-wider text-amber-100"
        >
          {stamp.label}
        </span>
      )}
    </div>
  );
}
