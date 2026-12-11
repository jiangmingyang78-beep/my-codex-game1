import type { EnemyState, GameEvent, RunState, Systems } from "@/core/types";
import { getAdventureSpecial } from "@/entities/adventureSpecialEnemies";
import { INK_RESONANCE } from "@/features/ink/sim/inkAbilityConfig";
import { getInkState } from "@/features/ink/sim/inkPolarity";
import { inkResonance } from "@/features/ink/sim/inkResonance";
import { hitEnemy } from "./enemyDamage";
import { clearPath } from "./enemyThreats";

export function releaseInkBursts(
  state: RunState,
  sys: Systems,
  events: GameEvent[],
): void {
  if (getInkState(state).stage !== 4) return;
  const current = inkResonance(state);
  const bursts = current.pendingBursts;
  if (bursts === 0) return;
  current.pendingBursts = 0;
  const { hero } = state;
  const tile = sys.world.tileSize;
  const {
    burstRangeTiles,
    burstPierceWidthTiles,
    burstDamage,
    burstMaxTargets,
  } = INK_RESONANCE;
  const reach = burstRangeTiles * tile;
  const width = burstPierceWidthTiles * tile;
  for (let shot = 0; shot < bursts; shot++) {
    const candidates: { enemy: EnemyState; distance: number }[] = [];
    for (const id in state.enemiesById) {
      const enemy = state.enemiesById[id];
      if (enemy.hp <= 0) continue;
      const distance = Math.hypot(enemy.x - hero.x, enemy.y - hero.y);
      if (
        distance > reach ||
        !clearPath(state, sys, hero.x, hero.y, enemy.x, enemy.y)
      )
        continue;
      const def = sys.data.enemies.get(enemy.enemyId);
      const unlocked = getAdventureSpecial(
        enemy.enemyId,
        def?.specialKey,
      )?.isUnlocked;
      if (unlocked && !unlocked(enemy, state, sys)) continue;
      candidates.push({ enemy, distance });
    }
    candidates.sort(
      (a, b) =>
        a.distance - b.distance ||
        (a.enemy.id < b.enemy.id ? -1 : Number(a.enemy.id !== b.enemy.id)),
    );
    const nearest = candidates[0];
    if (!nearest) return;
    const length = nearest.distance || 1;
    const dx = nearest.distance
      ? (nearest.enemy.x - hero.x) / length
      : hero.facingX;
    const dy = nearest.distance
      ? (nearest.enemy.y - hero.y) / length
      : hero.facingY;
    let landed = 0;
    for (const { enemy } of candidates) {
      const x = enemy.x - hero.x;
      const y = enemy.y - hero.y;
      if (x * dx + y * dy < 0 || Math.abs(x * dy - y * dx) > width) continue;
      if (
        hitEnemy(state, sys, enemy, burstDamage, events) &&
        ++landed >= burstMaxTargets
      )
        break;
    }
  }
}
