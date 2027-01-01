import bosses from "../../data/bosses.json";
import drops from "../../data/drops.json";
import enemies from "../../data/enemies.json";
import heroes from "../../data/heroes.json";
import light from "../../data/light.json";
import passives from "../../data/passives.json";
import rules from "../../data/rules.json";
import timeline from "../../data/timeline.json";
import weapons from "../../data/weapons.json";
import type { PastContent, World } from "./types";

// JSON imports widen string unions to string; sim.test.ts checks every reference.
export const pastContent = { heroes, weapons, passives, enemies, bosses, drops, timeline, rules, light } as unknown as PastContent;

/** A rectangle with no obstacles, for tests that control the field. */
export function openWorld(width = 3072, height = 3072): World {
  return {
    width,
    height,
    start: { x: width / 2, y: height / 2 },
    fires: [
      { id: "camp", x: width / 2, y: height / 2 },
      { id: "relay_fire", x: width / 2 + 768, y: height / 2 },
    ],
    blocked: (x, y) => x < 0 || y < 0 || x >= width || y >= height,
  };
}
