import {
  type KeyboardEvent,
  type MouseEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { uiStore } from "./store";

const gap = 8;

function fit(value: number, size: number, limit: number) {
  return Math.max(gap, Math.min(value, limit - size - gap));
}

/** Keep the tooltip close to its equipment badge without clipping at the game edge. */
export function useEquipmentTooltipPosition() {
  const tooltip = useRef<HTMLDivElement>(null);
  const [dismissed, setDismissed] = useState(false);
  const [hovered, setHovered] = useState(false);
  const heldEscape = useRef<AbortController | null>(null);
  const position = useCallback(() => {
    const panel = tooltip.current;
    const badge = panel?.parentElement;
    if (!panel || !badge) return;

    const { clientWidth, clientHeight } = document.documentElement;
    const anchor = badge.getBoundingClientRect();
    const { offsetLeft, offsetTop, offsetWidth, offsetHeight } = panel;
    const left = anchor.left + offsetLeft;
    const top = anchor.top + offsetTop;
    const opposite = anchor.left - gap - offsetWidth;
    const preferredX =
      left + offsetWidth + gap > clientWidth && opposite >= gap
        ? opposite
        : left;
    const x = fit(preferredX, offsetWidth, clientWidth);
    const y = fit(top, offsetHeight, clientHeight);
    panel.style.transform = `translate(${x - left}px, ${y - top}px)`;
  }, []);

  useEffect(() => {
    const panel = tooltip.current;
    if (!panel) return;
    const refreshVisible = () => {
      if (getComputedStyle(panel).visibility === "visible") position();
    };
    const observer = new ResizeObserver(refreshVisible);
    observer.observe(panel);
    const hud = panel.closest("[data-hud-equipment]")?.parentElement;
    if (hud) observer.observe(hud);
    window.addEventListener("resize", refreshVisible);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", refreshVisible);
    };
  }, [position]);

  useEffect(() => () => heldEscape.current?.abort(), []);

  useEffect(() => {
    if (!hovered || dismissed) return;
    // A pointer-opened tip does not own focus. Handle Escape after focused
    // controls, but before the window-level gameplay shortcut.
    const dismissHovered = (event: globalThis.KeyboardEvent) => {
      const panel = tooltip.current;
      if (
        event.key !== "Escape" ||
        event.defaultPrevented ||
        !panel ||
        panel.hidden ||
        !panel.parentElement?.matches(":hover") ||
        uiStore.get().screen !== "playing" ||
        document.querySelector("dialog[open]")
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      // Once the tip closes, auto-repeat still belongs to this same press.
      heldEscape.current?.abort();
      const hold = new AbortController();
      heldEscape.current = hold;
      const { signal } = hold;
      const release = () => {
        hold.abort();
        heldEscape.current = null;
      };
      document.addEventListener(
        "keydown",
        (next) => {
          if (next.key !== "Escape") return;
          if (!next.repeat) {
            release();
            return;
          }
          next.preventDefault();
          next.stopPropagation();
        },
        { capture: true, signal },
      );
      document.addEventListener(
        "keyup",
        (up) => {
          if (up.key === "Escape") release();
        },
        { capture: true, signal },
      );
      window.addEventListener("blur", release, { signal });
      setDismissed(true);
    };
    document.addEventListener("keydown", dismissHovered);
    return () => document.removeEventListener("keydown", dismissHovered);
  }, [hovered, dismissed]);

  const show = () => {
    setDismissed(false);
    position();
  };
  const focusTrigger = (event: MouseEvent<HTMLButtonElement>) => {
    event.currentTarget.focus();
    show();
  };
  const trigger = {
    onPointerEnter() {
      setHovered(true);
      show();
    },
    onPointerLeave() {
      setHovered(false);
    },
    onFocus: show,
    onKeyDown(event: KeyboardEvent<HTMLLIElement>) {
      if (event.key !== "Escape" || dismissed) return;
      event.preventDefault();
      event.stopPropagation();
      setDismissed(true);
    },
  };
  return { tooltip, dismissed, trigger, focusTrigger };
}
