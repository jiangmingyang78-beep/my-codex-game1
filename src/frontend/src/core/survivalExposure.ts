import rules from "@/data/survival_balance.json";

const { limits, sanity } = rules;
type Position = { x: number; y: number };
type HeatSource = Position & { radius: number; strength?: number };

export function thermalFalloff(position: Position, source: HeatSource): number {
  if (!(source.radius > 0)) return 0;
  const distance = Math.hypot(source.x - position.x, source.y - position.y);
  return Math.max(0, 1 - distance / source.radius) * (source.strength ?? 1);
}

export function heatAt(
  position: Position,
  sources: Iterable<HeatSource>,
): number {
  let heat = 0;
  for (const source of sources)
    heat = Math.max(heat, thermalFalloff(position, source));
  return Math.min(1, heat);
}

export function effectiveAir(
  base: number,
  ground: number,
  night: boolean,
  coldWeather: number,
): number {
  return (
    base +
    (ground - base) * limits.groundInfluence -
    (night ? limits.nightAirLoss : 0) -
    coldWeather * limits.weatherAirLoss
  );
}

export function isPitchDark(
  night: boolean,
  sky: number,
  block: number,
): boolean {
  return night && sky <= sanity.darkSky && block <= 0;
}

export function hasNearbyElite<T extends Position & { hp: number }>(
  position: Position,
  enemies: Iterable<T>,
  tile: number,
  elite: (enemy: T) => boolean,
): boolean {
  const range = (sanity.eliteRangeTiles * tile) ** 2;
  for (const enemy of enemies) {
    if (
      enemy.hp > 0 &&
      (enemy.x - position.x) ** 2 + (enemy.y - position.y) ** 2 <= range &&
      elite(enemy)
    )
      return true;
  }
  return false;
}
