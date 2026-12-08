import { useCallback, useEffect, useRef } from "react";

const gap = 8;

function fit(value: number, size: number, limit: number) {
  return Math.max(gap, Math.min(value, limit - size - gap));
}

/** Keep the tooltip close to its equipment badge without clipping at the game edge. */
export function useEquipmentTooltipPosition() {
  const tooltip = useRef<HTMLDivElement>(null);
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

  return { tooltip, position };
}
