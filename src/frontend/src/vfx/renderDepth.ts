/** Shared depth bands for Phaser world views and screen-space overlays. */
export const RENDER_DEPTH = {
  snowBase: -2,
  ground: -1,
  trailSnow: -0.875,
  snowAccents: -0.75,
  terrain: { scorched: -0.72, water: -0.66, ice: -0.6 },
  footprints: -0.5,
  fallingSnow: -0.25,
  legacyTelegraph: 0,
  groundLoot: 6,
  interact: 7,
  entityMin: 10,
  entityMax: 1900,
  projectile: 1998,
  combatParticles: 2000,
  combatGlow: 2001,
  campHalo: 2002,
  torchHalo: 2003,
  campFlame: 2004,
  night: 3000,
  vignette: 3000.125,
  terrainEmbers: 3000.25,
  heroFlame: 3000.5,
  torchEmbers: 3001,
  torchStancePulse: 3001.5,
  stormLightning: 3001.75,
  dashGhost: 3002,
  telegraph: 3003,
  slash: 3004,
  iceImpact: 3005,
  ambientParticles: 3010,
  ambientGlow: 3011,
  enemyHealth: 4000,
  floatingText: 9000,
  bossPointer: 9500,
  toast: 10000,
  entityOffset: {
    shadow: -0.5,
    shield: 0.5,
  },
  objectYOffset: {
    campBase: -1,
    door: 7,
  },
} as const;

/** Keep one depth unit per world pixel when the map fits. Compress taller maps into the same band. */
export function entityDepthAt(worldY: number, worldHeightPx: number): number {
  const { entityMin, entityMax } = RENDER_DEPTH;
  if (
    !Number.isFinite(worldHeightPx) ||
    worldHeightPx <= 0 ||
    Number.isNaN(worldY)
  ) {
    return entityMin;
  }
  const y = Math.min(worldHeightPx, Math.max(0, worldY));
  const range = entityMax - entityMin;
  return entityMin + Math.min(range, y * Math.min(1, range / worldHeightPx));
}
