import { type KeyboardEvent, useEffect, useRef } from "react";
import { commands } from "./commands";
import { uiStore } from "./store";

export function useLoadoutKeyboard(prep: boolean, onClose: () => void) {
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
        const target =
          document.querySelector<HTMLButtonElement>(
            "[data-eternal-resupply]",
          ) ??
          document.querySelector<HTMLButtonElement>(
            'button[aria-label="Pause"]',
          );
        target?.focus({ preventScroll: true });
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
        if (prep) commands.pause();
        else onClose();
      }
    },
    onKeyUp: (event: KeyboardEvent<HTMLElement>) => {
      event.stopPropagation();
    },
  };
}
