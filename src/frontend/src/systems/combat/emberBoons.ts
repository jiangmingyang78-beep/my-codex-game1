import {
  BOON_MODIFIER_KEYS,
  BOON_OFFER_SIZE,
  type BOON_SOURCES,
  BOON_WEIGHTS,
  BOON_BASE_MODIFIERS as baseModifiers,
} from "@/core/combatConstants";
import { type Rng, hashString, rollRun } from "@/core/rng";

/** @public Constants retained at the original combat module path. */
export {
  BOON_MODIFIER_KEYS,
  BOON_OFFER_SIZE,
  BOON_SOURCES,
  BOON_WEIGHTS,
} from "@/core/combatConstants";

type BoonModifiers = typeof baseModifiers;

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
    let total = 0;
    for (const boon of pool) total += BOON_WEIGHTS[boon.rarity];
    let roll = rng() * total;
    let index = 0;
    for (; index < pool.length; index++) {
      roll -= BOON_WEIGHTS[pool[index].rarity];
      if (roll < 0) break;
    }
    // A caller's RNG that never crosses zero used to select splice(-1, 1).
    if (index === pool.length) index--;
    result.push(pool[index]);
    for (let i = index + 1; i < pool.length; i++) pool[i - 1] = pool[i];
    pool.pop();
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

export function capDimConcealment(bonus: number): number {
  return Math.min(0.9, bonus);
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
