import { type Rng, hashString, rollRun } from "@/core/rng";

export const BOON_WEIGHTS = { common: 6, rare: 3, epic: 1 } as const;
export const BOON_OFFER_SIZE = 3;
export const BOON_SOURCES = ["peak", "elite"] as const;

const baseModifiers = {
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

type BoonModifiers = typeof baseModifiers;
export const BOON_MODIFIER_KEYS = Object.keys(
  baseModifiers,
) as (keyof BoonModifiers)[];

export interface EmberBoon {
  id: string;
  name: string;
  desc: string;
  rarity: keyof typeof BOON_WEIGHTS;
  tags: readonly string[];
  modifiers: Partial<BoonModifiers>;
}

export interface BoonOffer {
  source: (typeof BOON_SOURCES)[number];
  ids: string[];
}

export interface EmberBoonState {
  rngState: number;
  ranks: Record<string, number>;
  offers: BoonOffer[];
}

export function createEmberBoonState(seed: number): EmberBoonState {
  return {
    rngState: (seed ^ hashString("ember_boons")) >>> 0,
    ranks: {},
    offers: [],
  };
}

export function drawEmberBoons(
  catalog: Iterable<EmberBoon>,
  rng: Rng,
): EmberBoon[] {
  const pool = [...catalog];
  const result: EmberBoon[] = [];
  while (result.length < BOON_OFFER_SIZE && pool.length) {
    const total = pool.reduce(
      (sum, boon) => sum + BOON_WEIGHTS[boon.rarity],
      0,
    );
    let roll = rng() * total;
    const index = pool.findIndex((boon) => {
      roll -= BOON_WEIGHTS[boon.rarity];
      return roll < 0;
    });
    result.push(pool.splice(index, 1)[0]);
  }
  return result;
}

export function queueBoonOffer(
  state: EmberBoonState,
  catalog: ReadonlyMap<string, EmberBoon>,
  source: BoonOffer["source"],
): BoonOffer {
  const offer = {
    source,
    ids: drawEmberBoons(catalog.values(), () => rollRun(state)).map(
      (boon) => boon.id,
    ),
  };
  state.offers.push(offer);
  return offer;
}

export function selectEmberBoon(state: EmberBoonState, id: string): boolean {
  if (!state.offers[0]?.ids.includes(id)) return false;
  state.ranks = { ...state.ranks, [id]: boonRank(state, id) + 1 };
  state.offers.shift();
  return true;
}

export function boonRank(state: EmberBoonState, id: string): number {
  return Object.hasOwn(state.ranks, id) ? state.ranks[id] : 0;
}

export function emberBoonModifiers(
  run: { emberBoons?: EmberBoonState },
  catalog: ReadonlyMap<string, EmberBoon>,
): Readonly<BoonModifiers> {
  if (!run.emberBoons) return baseModifiers;
  const totals = { ...baseModifiers };
  for (const [id, rank] of Object.entries(run.emberBoons.ranks)) {
    const modifiers = catalog.get(id)?.modifiers;
    for (const key of BOON_MODIFIER_KEYS)
      totals[key] += (modifiers?.[key] ?? 0) * rank;
  }
  return totals;
}
