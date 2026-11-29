import { getBrowserStorage } from "@/core/storage";
import { useSyncExternalStore } from "react";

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

let current = loadPreference();
const listeners = new Set<() => void>();

export function setTouchPreference(next: Partial<TouchPreference>): void {
  current = { ...current, ...next };
  try {
    getBrowserStorage()?.setItem(key, JSON.stringify(current));
  } catch {
    // Settings still apply to the current page when storage is unavailable.
  }
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
const getPreference = () => current;
export const useTouchPreference = () =>
  useSyncExternalStore(subscribe, getPreference, () => defaults);
