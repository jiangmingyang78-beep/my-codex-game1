import { chemistrySpeed } from "@/core/chemistryStatus";
import { ATTR } from "@/core/features/attributes";
import { simFeatures } from "@/core/features/featureRegistry";
import { getHero } from "@/core/gameData";
import { temperatureComfort } from "@/core/survivalCouplingSystem";
import type { RunState, Systems } from "@/core/types";
import { chillSpeed } from "./buffs";
import { heroMoveSpeedMultiplier } from "./itemEffects";
import { torchMovementMultiplier } from "./world/torchStance";

export function heroWalkSpeed(
  state: RunState,
  sys: Systems,
  regionSpeed: number,
): number {
  const { hero } = state;
  const { data } = sys;
  const tileSize = sys.world.tileSize;
  const tx = Math.floor(hero.x / tileSize);
  const ty = Math.floor(hero.y / tileSize);
  const surface = sys.world.getTileMeta?.(tx, ty);
  return (
    data.balance.hero.moveSpeedPxPerSec *
    (getHero(data, state.heroId).traits.moveSpeedMult ?? 1) *
    heroMoveSpeedMultiplier(data, state.inventory) *
    torchMovementMultiplier(state, sys) *
    simFeatures.modify(state, ATTR.move, 1, sys, tx, ty) *
    temperatureComfort(state.survivalCondition) *
    regionSpeed *
    chemistrySpeed(hero, true) *
    chillSpeed(hero, state.elapsedSec) *
    state.elements.speed(
      tx,
      ty,
      surface?.walkSpeedMultiplier ?? 1,
      surface?.snowDepth ?? 0,
    )
  );
}
