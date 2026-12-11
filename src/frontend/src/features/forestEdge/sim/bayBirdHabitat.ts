import type { ForestState } from "./state";
import { geography } from "./waterState";

const { birdsFrom, birdsUntil } = geography.bay;

export function bayBirdWindow(state: ForestState): boolean {
  const { laid } = state.water.bay;
  const age = laid ? state.day - laid : -1;
  return (
    age >= 1 &&
    age <= 4 &&
    state.minute >= birdsFrom &&
    state.minute <= birdsUntil
  );
}

export function bayBirdCanFeed(amount: number, gathered: boolean): boolean {
  return amount >= 2 && !gathered;
}
