import { HUD_ENTITY, HudPresenceTrait } from "@/core/ecs/hudTraits";
import { getBrowserStorage } from "@/core/storage";
import { useSyncExternalStore } from "react";
import { useTrait } from "./useTrait";

type Mode = "auto" | "on" | "off";
type Side = "left" | "right";
type TouchPreference = { mode: Mode; movementSide: Side };
const key = "emberwood-torch:touch-controls:v1";
const defaults: TouchPreference = { mode: "auto", movementSide: "left" };

function loadPreference(): TouchPreference {
  try {
    const data = JSON.parse(getBrowserStorage()?.getItem(key) ?? "null");
    return {
      mode: data?.mode === "on" || data?.mode === "off" ? data.mode : "auto",
      movementSide: data?.movementSide === "right" ? "right" : "left",
    };
  } catch {
    return defaults;
  }
}

const defaultSettings = { ...defaults, savePending: false };
let current = { ...loadPreference(), savePending: false };
const listeners = new Set<() => void>();

export function setTouchPreference(next: Partial<TouchPreference>): void {
  const { mode, movementSide } = { ...current, ...next };
  let savePending = true;
  try {
    const storage = getBrowserStorage();
    if (storage) {
      storage.setItem(key, JSON.stringify({ mode, movementSide }));
      savePending = false;
    }
  } catch {
    // Keep the current choices available for a retry.
  }
  current = { mode, movementSide, savePending };
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const getPreference = () => current;
const coarsePointer = "(pointer: coarse)";
function subscribeToPointer(listener: () => void) {
  const pointer = window.matchMedia(coarsePointer);
  pointer.addEventListener("change", listener);
  return () => pointer.removeEventListener("change", listener);
}

export function useTouchControls() {
  const preference = useSyncExternalStore(
    subscribe,
    getPreference,
    () => defaultSettings,
  );
  const available = useTrait(HUD_ENTITY, HudPresenceTrait, "prep") === false;
  const coarse = useSyncExternalStore(
    subscribeToPointer,
    () => window.matchMedia(coarsePointer).matches,
    () => false,
  );
  return {
    ...preference,
    enabled:
      available &&
      (preference.mode === "on" || (preference.mode === "auto" && coarse)),
  };
}
