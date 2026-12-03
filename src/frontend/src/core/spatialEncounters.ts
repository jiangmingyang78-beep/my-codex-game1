import type { EnemyDef } from "./dataTypes";
import { regionDepth, spatialScale, spatialTier } from "./spatialGradient";
import type { EnemyState, Systems } from "./types";

export function adventureTier(sys: Systems, x: number, y: number): number {
  const { tileSize, campfire, regions } = sys.world;
  const tx = x / tileSize;
  const ty = y / tileSize;
  const region = regions.find(
    (bounds) =>
      tx >= bounds.x0 &&
      tx < bounds.x1 + 1 &&
      ty >= bounds.y0 &&
      ty < bounds.y1 + 1,
  );
  return spatialTier(
    { x: tx, y: ty },
    { x: campfire.x / tileSize, y: campfire.y / tileSize },
    "adventure",
    regionDepth(region?.id ?? ""),
  );
}

export function enemyMaxHealth(
  base: number,
  sys: Systems,
  x: number,
  y: number,
): number {
  return base * spatialScale("health", adventureTier(sys, x, y));
}

export function scaleEnemyDefinition(def: EnemyDef, tier: number): EnemyDef {
  const health = spatialScale("health", tier);
  const attack = spatialScale("attack", tier);
  if (health === 1 && attack === 1) return def;
  return {
    ...def,
    maxHp: def.maxHp * health,
    attackDamage: def.attackDamage * attack,
    ...(def.phases && {
      phases: def.phases.map((stage) =>
        stage.overrides?.attackDamage === undefined
          ? stage
          : {
              ...stage,
              overrides: {
                ...stage.overrides,
                attackDamage: stage.overrides.attackDamage * attack,
              },
            },
      ),
    }),
  };
}

const profiles = new WeakMap<
  EnemyState,
  {
    world: Systems["world"];
    source: EnemyDef;
    homeX: number;
    homeY: number;
    def: EnemyDef;
  }
>();

/** Use home coordinates so pulling an enemy across regions does not change its profile. */
export function adventureEnemyDefinition(
  sys: Systems,
  enemy: EnemyState,
  source: EnemyDef,
): EnemyDef {
  const { homeX, homeY } = enemy;
  const cached = profiles.get(enemy);
  if (
    cached?.world === sys.world &&
    cached.source === source &&
    cached.homeX === homeX &&
    cached.homeY === homeY
  )
    return cached.def;
  const def = scaleEnemyDefinition(source, adventureTier(sys, homeX, homeY));
  profiles.set(enemy, { world: sys.world, source, homeX, homeY, def });
  return def;
}
