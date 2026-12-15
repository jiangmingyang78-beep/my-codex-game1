import type { HeroDef } from "@/core";
import { UserRound } from "lucide-react";
import { type CSSProperties, useLayoutEffect, useRef, useState } from "react";
import { BoonSelectOverlay } from "./BoonSelectOverlay";
import { commands } from "./commands";
import { useUi } from "./store";

export function HeroPortrait({
  hero,
  unlocked,
  displayImage = true,
}: {
  hero: Pick<HeroDef, "id" | "name">;
  unlocked: boolean;
  displayImage?: boolean;
}) {
  const [failedId, setFailedId] = useState<string | null>(null);
  const failed = failedId === hero.id;
  const frame = `h-24 w-24 shrink-0 border border-border select-none ${unlocked ? "" : "grayscale brightness-50"}`;
  if (failed || !displayImage) {
    return (
      <div
        aria-hidden="true"
        className={`${frame} flex flex-col items-center justify-center gap-0.5 bg-night/80 text-frost`}
      >
        <UserRound size={18} aria-hidden="true" className="opacity-75" />
        <span className="font-pixel text-xs font-bold leading-none">
          {hero.name.slice(0, 1)}
        </span>
      </div>
    );
  }
  return (
    <img
      src={`${import.meta.env.BASE_URL}assets/portraits/${hero.id}.webp`}
      className={`${frame} object-cover object-center [image-rendering:auto]`}
      alt=""
      decoding="async"
      draggable={false}
      onError={() => setFailedId(hero.id)}
    />
  );
}

const TONE = {
  info: "border-border text-foreground",
  good: "border-success text-success",
  warn: "border-warning text-warning",
} as const;

export function EmberBoonOverlay() {
  const offer = useUi((s) => s.boonOffer);
  return offer ? (
    <BoonSelectOverlay
      key={offer.cards.map(({ boon }) => boon.id).join(",")}
      offer={offer}
    />
  ) : null;
}

export function Toasts() {
  const toasts = useUi((s) => s.toasts);
  if (toasts.length === 0) return null;
  return (
    <div
      className="hud-island pointer-events-none absolute bottom-28 left-1/2 flex w-[min(24rem,90vw)] -translate-x-1/2 flex-col items-center gap-2 sm:bottom-32"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <p
          key={t.id}
          className={`pixel-panel-flat w-full px-3 py-2 text-center text-sm ${TONE[t.tone]}`}
        >
          {t.text}
        </p>
      ))}
    </div>
  );
}

export function PromptBubble() {
  const prompt = useUi((s) => s.prompt);
  const button = useRef<HTMLButtonElement>(null);
  const spaceStartedHere = useRef(false);
  const visible = Boolean(prompt);
  useLayoutEffect(() => {
    const element = button.current;
    if (!visible || !element) return;
    const measure = () => {
      const { width, height } = element.getBoundingClientRect();
      element.style.setProperty("--prompt-width", `${width}px`);
      element.style.setProperty("--prompt-height", `${height}px`);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [visible]);
  if (!prompt) return null;
  return (
    <button
      type="button"
      ref={button}
      aria-label={prompt.text}
      aria-keyshortcuts={prompt.key === "E / Attack" ? "E Space" : prompt.key}
      onKeyDown={(event) => {
        // Let Space activate the focused button instead of attacking in Phaser.
        if (event.code !== "Space") return;
        if (!event.repeat) spaceStartedHere.current = true;
        if (spaceStartedHere.current) event.stopPropagation();
      }}
      onKeyUp={(event) => {
        if (event.code !== "Space" || !spaceStartedHere.current) return;
        spaceStartedHere.current = false;
        event.stopPropagation();
      }}
      onBlur={() => {
        spaceStartedHere.current = false;
      }}
      onClick={(event) => {
        commands.interact();
        if (event.detail !== 0) event.currentTarget.blur();
      }}
      style={
        {
          "--prompt-x": `${prompt.x}px`,
          "--prompt-y": `${prompt.y}px`,
          transform:
            "translate3d(clamp(8px, calc(var(--prompt-x) - var(--prompt-width, 0px) / 2), calc(100dvw - var(--prompt-width, 0px) - 8px)), clamp(8px, calc(var(--prompt-y) - var(--prompt-height, 0px)), calc(100dvh - var(--prompt-height, 0px) - 8px)), 0)",
        } as CSSProperties
      }
      className="hud-island pixel-panel-flat font-pixel pointer-events-auto absolute left-0 top-0 w-max max-w-[min(16rem,calc(100%_-_1rem))] break-words px-3 py-1 text-xs text-ember-glow focus-visible:outline-2 focus-visible:outline-frost [@media(pointer:coarse)]:min-h-11"
    >
      <kbd className="mr-2 rounded border border-current px-1 [@media(pointer:coarse)]:hidden">
        {prompt.key}
      </kbd>
      {prompt.text}
    </button>
  );
}
