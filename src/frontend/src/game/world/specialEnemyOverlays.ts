import type { EnemyState, RunState, Systems } from "@/core/types";
import type { SpecialOverlayRenderer } from "@/entities/EnemyEntity";
import { getAdventureSpecial } from "@/entities/adventureSpecialEnemies";

const overlays = new Map<string, SpecialOverlayRenderer>([
  [
    "front_shield",
    (g, enemy, tileSize) => {
      const up = enemy.phase === "idle" || enemy.phase === "chase";
      const angle = Math.atan2(enemy.dirY || 0, enemy.dirX || 1);
      g.lineStyle(2, up ? 0xffe4a8 : 0x8b786c, up ? 0.95 : 0.45);
      g.beginPath();
      g.arc(enemy.x, enemy.y, tileSize * 0.65, angle - 0.7, angle + 0.7);
      g.strokePath();
    },
  ],
  [
    "light_phase",
    (g, enemy, tileSize) => {
      g.lineStyle(1, 0x7ce8ff, 0.7).strokeCircle(
        enemy.x,
        enemy.y,
        tileSize * 0.55,
      );
    },
  ],
]);

export function getSpecialEnemyOverlay(
  enemy: EnemyState,
  specialKey: string | undefined,
  state: RunState,
  sys: Systems,
): SpecialOverlayRenderer | undefined {
  const rule = getAdventureSpecial(enemy.enemyId, specialKey);
  if (!rule) return;
  const draw = overlays.get(rule.id);
  if (draw && (!rule.isUnlocked || rule.isUnlocked(enemy, state, sys)))
    return draw;
}
