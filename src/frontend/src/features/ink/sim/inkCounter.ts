import type { RunState, Systems } from "@/core/types";
import { ignite } from "@/systems/world/runLight";
import { INK_LIMITS } from "./inkAbilityConfig";
import {
  PAPER_LIGHT_PREFIX,
  getInkState,
  sampleInkPolarity,
} from "./inkPolarity";

export function inkCounter(state: RunState, sys: Systems): number {
  const ink = getInkState(state);
  const { hero } = state;
  const size = sys.world.tileSize;
  if (
    ink.stage !== 4 ||
    sampleInkPolarity(
      state,
      sys,
      Math.floor(hero.x / size),
      Math.floor(hero.y / size),
    ).polarity !== "INK_BLACK"
  )
    return 0;
  const max = sys.data.balance.stats.light.max;
  const bonus = Math.min(
    max - hero.light,
    max * INK_LIMITS.riposteTorchRestoreRatio,
  );
  hero.light += bonus;
  ink.hpDrainAccum = 0;
  ignite(
    state,
    {
      id: `${PAPER_LIGHT_PREFIX}${hero.x},${hero.y}`,
      x: hero.x,
      y: hero.y,
      radius: size * INK_LIMITS.paperLightRadiusTiles,
    },
    INK_LIMITS.paperLightSec,
  );
  ink.heroPolarity = "PAPER_WHITE";
  return bonus;
}
