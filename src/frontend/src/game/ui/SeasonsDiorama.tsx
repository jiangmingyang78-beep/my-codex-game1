import { CloudRain, Flame, Leaf, Sparkles } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  DIORAMA_H,
  DIORAMA_W,
  SEASONS,
  SEASON_DURATION_SEC,
  type SeasonId,
} from "./seasons/seasonsData";
import { sampleDioramaState } from "./seasons/seasonsSample";
import { drawSeasonalScene } from "./seasons/seasonsScene";
import { drawSeasonalAtmosphere } from "./seasons/seasonsWeather";

const seasonIcons = {
  spring: <CloudRain size={13} aria-hidden="true" className="text-frost" />,
  summer: <Sparkles size={13} aria-hidden="true" className="text-warning" />,
  autumn: <Leaf size={13} aria-hidden="true" className="text-ember" />,
  winter: <Flame size={13} aria-hidden="true" className="text-ember-glow" />,
} satisfies Record<SeasonId, unknown>;

/** Stardew-inspired 4-season pixel diorama cycling lighting and weather for the landing menu. */
export function SeasonsDiorama() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const startMsRef = useRef(0);
  const offsetSecRef = useRef(0);
  const pausedAtRef = useRef<number | null>(null);
  const setPreviewPaused = useRef<((pause: boolean) => void) | null>(null);
  const lastIndexRef = useRef(0);
  const [activeIndex, setActiveIndex] = useState(0);
  const [previewPaused, setPreviewPausedLabel] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.imageSmoothingEnabled = false;

    const motion = globalThis.matchMedia?.("(prefers-reduced-motion: reduce)");
    let reduced = motion?.matches ?? false;
    let manuallyPaused = false;
    let visible = true;
    let mounted = true;
    let rafId: number | null = null;
    const startMs = performance.now();
    startMsRef.current = startMs;
    pausedAtRef.current = reduced ? startMs : null;

    const renderFrame = (nowMs: number) => {
      rafId = null;
      const elapsedSec =
        ((pausedAtRef.current ?? nowMs) - startMsRef.current) / 1000;
      const cycleSec = offsetSecRef.current + elapsedSec;
      const st = sampleDioramaState(cycleSec);
      if (st.seasonIndex !== lastIndexRef.current) {
        lastIndexRef.current = st.seasonIndex;
        setActiveIndex(st.seasonIndex);
      }
      drawSeasonalScene(ctx, st, elapsedSec);
      drawSeasonalAtmosphere(ctx, st, elapsedSec);
      syncAnimation();
    };

    function syncAnimation() {
      if (mounted && visible && pausedAtRef.current === null) {
        if (rafId === null) rafId = requestAnimationFrame(renderFrame);
      } else if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    }

    function syncPause() {
      const now = performance.now();
      if (reduced || manuallyPaused) {
        pausedAtRef.current ??= now;
      } else if (pausedAtRef.current !== null) {
        startMsRef.current += now - pausedAtRef.current;
        pausedAtRef.current = null;
      }
      syncAnimation();
    }

    setPreviewPaused.current = (paused) => {
      manuallyPaused = paused;
      syncPause();
    };

    const changeMotion = (event: MediaQueryListEvent) => {
      reduced = event.matches;
      syncPause();
    };
    const observer = globalThis.IntersectionObserver
      ? new IntersectionObserver(([entry]) => {
          visible = entry.isIntersecting;
          syncAnimation();
        })
      : null;
    renderFrame(startMs);
    observer?.observe(canvas);
    motion?.addEventListener("change", changeMotion);
    return () => {
      mounted = false;
      setPreviewPaused.current = null;
      observer?.disconnect();
      motion?.removeEventListener("change", changeMotion);
      syncAnimation();
    };
  }, []);

  const jumpToSeason = (index: number) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    const elapsedSec =
      ((pausedAtRef.current ?? performance.now()) - startMsRef.current) / 1000;
    const targetSec = index * SEASON_DURATION_SEC + 0.8;
    offsetSecRef.current = targetSec - elapsedSec;
    lastIndexRef.current = index;
    setActiveIndex(index);
    if (ctx) {
      const st = sampleDioramaState(targetSec);
      drawSeasonalScene(ctx, st, elapsedSec);
      drawSeasonalAtmosphere(ctx, st, elapsedSec);
    }
  };

  const season = SEASONS[activeIndex];
  return (
    <section
      aria-labelledby="season-preview-label"
      className="relative overflow-hidden border-2 border-border bg-night"
    >
      <div
        id="season-preview-panel"
        role="tabpanel"
        aria-labelledby={`season-preview-tab-${season.id}`}
        aria-describedby="season-preview-weather"
      >
        <canvas
          ref={canvasRef}
          width={DIORAMA_W}
          height={DIORAMA_H}
          className="block aspect-[320/124] w-full [image-rendering:pixelated]"
        />
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-2 bg-gradient-to-b from-night/80 via-night/40 to-transparent px-2.5 py-2">
        <div className="flex items-center gap-1.5 border border-border/80 bg-night/75 px-2 py-0.5 text-xs">
          {seasonIcons[season.id]}
          <span className="font-pixel font-bold text-foreground">
            {season.title}
          </span>
          <span
            id="season-preview-weather"
            className="hidden text-frost sm:inline"
          >
            · {season.timeLabel} · {season.weatherLabel}
          </span>
        </div>
        <div
          role="tablist"
          aria-label="Seasons"
          className="pointer-events-auto flex gap-1"
        >
          {SEASONS.map((item, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`season-preview-tab-${item.id}`}
                aria-controls="season-preview-panel"
                aria-selected={active}
                tabIndex={active ? 0 : -1}
                onClick={() => jumpToSeason(idx)}
                onKeyDown={(event) => {
                  if (event.altKey || event.ctrlKey || event.metaKey) return;
                  const total = SEASONS.length;
                  let next: number;
                  switch (event.key) {
                    case "ArrowLeft":
                      next = (idx + total - 1) % total;
                      break;
                    case "ArrowRight":
                      next = (idx + 1) % total;
                      break;
                    case "Home":
                      next = 0;
                      break;
                    case "End":
                      next = total - 1;
                      break;
                    default:
                      return;
                  }
                  event.preventDefault();
                  event.currentTarget.parentElement
                    ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
                    [next]?.focus();
                  jumpToSeason(next);
                }}
                className={`font-pixel border px-1.5 py-0.5 text-xs transition-colors ${
                  active
                    ? "border-ember bg-ember/20 text-ember"
                    : "border-border/80 bg-night/70 text-muted-foreground hover:border-frost hover:text-foreground"
                }`}
              >
                {item.shortLabel}
              </button>
            );
          })}
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-night/85 via-night/40 to-transparent px-2.5 py-1.5 text-xs text-frost">
        <span id="season-preview-label">Four-season preview</span>
        <button
          type="button"
          className="pointer-events-auto min-h-8 border border-border bg-night/85 px-2 text-foreground focus-visible:outline-2 focus-visible:outline-frost [@media(pointer:coarse)]:min-h-11"
          onClick={() => {
            const next = !previewPaused;
            setPreviewPaused.current?.(next);
            setPreviewPausedLabel(next);
          }}
        >
          {previewPaused ? "Resume preview" : "Pause preview"}
        </button>
      </div>
    </section>
  );
}
