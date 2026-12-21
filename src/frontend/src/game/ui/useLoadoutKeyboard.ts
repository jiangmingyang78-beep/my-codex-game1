import { type KeyboardEvent, type MouseEvent, useEffect, useRef } from "react";
import { commands } from "./commands";
import { uiStore } from "./store";

export function useLoadoutKeyboard(
  prep: boolean,
  onClose: () => void,
  pendingPicks: number,
) {
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    panel.current?.focus({ preventScroll: true });
    return () => {
      queueMicrotask(() => {
        if (
          uiStore.get().screen !== "playing" ||
          document.activeElement !== document.body
        )
          return;
        (
          document.querySelector<HTMLButtonElement>(
            "[data-eternal-resupply]",
          ) ??
          document.querySelector<HTMLButtonElement>(
            'button[aria-label="Pause"]',
          )
        )?.focus({ preventScroll: true });
      });
    };
  }, []);
  return {
    ref: panel,
    tabIndex: -1,
    "data-game-input-block": true,
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      event.stopPropagation();
      if (event.key === "Escape") {
        event.preventDefault();
        if (event.repeat) return;
        if (prep) commands.pause();
        else onClose();
      }
    },
    onClickCapture: (event: MouseEvent<HTMLElement>) => {
      if (prep || pendingPicks <= 1 || event.detail !== 0) return;
      const current =
        event.target instanceof Element
          ? event.target.closest<HTMLButtonElement>(
              "button[data-resupply-pick]",
            )
          : null;
      if (!current) return;
      const options = Array.from(
        event.currentTarget.querySelectorAll<HTMLButtonElement>(
          "button[data-resupply-pick]:enabled",
        ),
      );
      const next =
        options[options.indexOf(current) + 1] ??
        options.find((option) => option !== current);
      next?.focus();
    },
    onKeyUp: (event: KeyboardEvent<HTMLElement>) => {
      event.stopPropagation();
    },
  };
}
