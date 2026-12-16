import { useLayoutEffect, useRef } from "react";
import { commands } from "./commands";

export function useCraftFilterFocus(readyOnly: boolean, newOnly: boolean) {
  const readyFilter = useRef<HTMLInputElement>(null);
  const newFilter = useRef<HTMLInputElement>(null);
  const pending = useRef<HTMLButtonElement | null>(null);

  useLayoutEffect(() => {
    const trigger = pending.current;
    pending.current = null;
    if (
      readyOnly &&
      trigger &&
      !trigger.isConnected &&
      document.activeElement === document.body
    )
      readyFilter.current?.focus({ preventScroll: true });
  });

  function viewRecipe(id: string) {
    commands.viewRecipe(id);
    if (newOnly) {
      newFilter.current?.focus({ preventScroll: true });
    } else if (
      readyOnly &&
      document.activeElement instanceof HTMLButtonElement
    ) {
      pending.current = document.activeElement;
    }
  }
  return { readyFilter, newFilter, viewRecipe };
}
