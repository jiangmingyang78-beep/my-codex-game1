export const BOSS_PHASES = [
  "probe",
  "windup",
  "combo",
  "recover",
  "staggered",
] as const;

export const BOON_WEIGHTS = { common: 6, rare: 3, epic: 1 } as const;
export const BOON_OFFER_SIZE = 3;
export const BOON_SOURCES = ["peak", "elite"] as const;

export const BOON_BASE_MODIFIERS = {
  flareMoveSpeed: 0,
  flareTrailSec: 0,
  flareDurationSec: 0,
  flareBurnSec: 0,
  dimBackstabDamage: 0,
  dimBackstabFuel: 0,
  dimConcealment: 0,
  iceRiposteRadius: 0,
  scorchedRiposteForce: 0,
  scorchedRiposteBurnSec: 0,
  waterRiposteBlindSec: 0,
  eliteFuel: 0,
  eliteAttackSpeed: 0,
  eliteHasteSec: 0,
};

export const BOON_MODIFIER_KEYS = Object.keys(
  BOON_BASE_MODIFIERS,
) as (keyof typeof BOON_BASE_MODIFIERS)[];

export const TENSION_PHASES = ["calm", "build", "peak", "relief"] as const;

export const ADVENTURE_SPECIAL_IDS = Object.freeze([
  "front_shield",
  "pack_howl",
  "immobile_turret",
  "light_phase",
  "coal_drain",
  "coal_shade",
] as const);
