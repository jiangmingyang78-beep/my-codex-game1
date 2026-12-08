import { checkpointMemory } from "@/core/checkpointMemory";
import type { RunState } from "./types";

const godModeByState = checkpointMemory<RunState, boolean>();

export function isDevGodMode(state: RunState): boolean {
  if (!(import.meta.env.DEV || import.meta.env.SSR)) return false;
  return godModeByState.get(state) ?? false;
}

export function toggleDevGodMode(state: RunState): boolean {
  if (!(import.meta.env.DEV || import.meta.env.SSR)) return false;
  const next = !(godModeByState.get(state) ?? false);
  godModeByState.set(state, next);
  return next;
}
