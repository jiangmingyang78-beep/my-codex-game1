import { type CSSProperties, useLayoutEffect, useRef } from "react";
import { BoonSelectOverlay } from "./BoonSelectOverlay";
import { commands } from "./commands";
import { useUi } from "./store";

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
      className="pointer-events-none absolute bottom-28 left-1/2 flex w-[min(24rem,90vw)] -translate-x-1/2 flex-col items-center gap-2 sm:bottom-32"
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
  const key = prompt.text.match(/^E(?: \/ Attack)? /)?.[0];
  return (
    <button
      type="button"
      ref={button}
      onClick={(e) => {
        commands.interact();
        e.currentTarget.blur();
      }}
      style={
        {
          "--prompt-x": `${prompt.x}px`,
          "--prompt-y": `${prompt.y}px`,
          left: "clamp(8px, calc(var(--prompt-x) - var(--prompt-width, 0px) / 2), calc(100% - var(--prompt-width, 0px) - 8px))",
          top: "clamp(8px, calc(var(--prompt-y) - var(--prompt-height, 0px)), calc(100% - var(--prompt-height, 0px) - 8px))",
        } as CSSProperties
      }
      className="pixel-panel-flat font-pixel pointer-events-auto absolute w-max max-w-[min(16rem,calc(100%_-_1rem))] break-words px-3 py-1 text-xs text-ember-glow [@media(pointer:coarse)]:min-h-11"
    >
      {key && (
        <kbd className="mr-2 rounded border border-current px-1 [@media(pointer:coarse)]:hidden">
          {key.trim()}
        </kbd>
      )}
      {prompt.text.slice(key?.length ?? 0)}
    </button>
  );
}
