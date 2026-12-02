import type { RunState } from "./types";

const godModeByState = new WeakMap<RunState, boolean>();

export function isDevGodMode(state: RunState): boolean {
  if (!import.meta.env.DEV) return false;
  return godModeByState.get(state) ?? false;
}

export function toggleDevGodMode(state: RunState): boolean {
  if (!import.meta.env.DEV) return false;
  const next = !(godModeByState.get(state) ?? false);
  godModeByState.set(state, next);
  return next;
}
