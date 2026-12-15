import { daysSinceJ2000 } from "./orbits.js";

export function createRuntimeState(now = Date.now()) {
  return {
    seconds: 0,
    days: daysSinceJ2000(now),
    speed: 20,
    paused: false,
    selected: null,
    hovered: null,
    matches: new Set(),
    links: [],
    query: "",
  };
}
