import config from "@/data/encounters.json";
import type {
  EncounterSetPieceSchema,
  StampEntity,
  StampProp,
  StampTrigger,
} from "../world/setPieceStamp";
import {
  ENCOUNTER_DISTRICT_SIZE as SIDE,
  placeEncounter,
} from "./encounterPlacement";
import { CURRENT_SURVIVAL_GENERATION, SURVIVAL_CAMP } from "./survivalBiomes";
import { classifySurvivalBiome } from "./survivalClimatePass";
import { chunkHash, sampleClimate, seededValue } from "./survivalNoise";

export { resolveEncounter } from "@/core/ldtkSetPiece";

export const encounterTemplates: readonly EncounterSetPieceSchema[] =
  config.setPieces;
export const encounterById = new Map(encounterTemplates.map((p) => [p.id, p]));

export const districtOffset = (
  seed: number,
  x: number,
  y: number,
  salt: number,
) => 5 + (chunkHash(seed, x, y, salt) % (SIDE - 10));
export interface PlacedEncounter {
  id: string;
  templateId: string;
  x: number;
  y: number;
  left: number;
  top: number;
  w: number;
  h: number;
  trigger: StampTrigger;
  tiles: number[];
  props: StampProp[];
  entities: StampEntity[];
}
type RoadChunk = { terrain: Uint8Array; reserved: Uint8Array };
export type RoadReader = (
  seed: number,
  cx: number,
  cy: number,
  generation: number,
) => RoadChunk;

/** Only pure readers permit candidate rejection before road generation. */
export type RoadSource = RoadReader | { readonly pure: RoadReader };

export function createEncounterPlanner(read: RoadSource) {
  const plans = new Map<string, PlacedEncounter[]>();
  return (seed: number, generation = CURRENT_SURVIVAL_GENERATION) => {
    const key = `${seed}:${generation}`;
    let plan = plans.get(key);
    if (!plan) {
      const templates = encounterTemplates.filter(
        (piece) => (piece.introducedIn ?? 3) <= Math.min(generation, 5),
      );
      plan = planEncounters(seed, read, templates, generation);
      if (generation >= 6) {
        const additions = encounterTemplates.filter(
          (piece) =>
            piece.introducedIn !== undefined &&
            piece.introducedIn >= 6 &&
            piece.introducedIn <= generation,
        );
        plan = planEncounters(seed, read, additions, generation, plan);
      }
      if (plans.size >= 4) plans.delete(plans.keys().next().value!);
      plans.set(key, plan);
    }
    return plan;
  };
}

// Nearest districts first. A fixed global candidate order makes quotas independent of chunk visits.
export function planEncounters(
  seed: number,
  read: RoadSource,
  templates = encounterTemplates,
  generation = CURRENT_SURVIVAL_GENERATION,
  existing: readonly PlacedEncounter[] = [],
) {
  const placed = [...existing];
  const counts = new Map<string, number>();
  const districts = [];
  for (let dy = -10; dy <= 10; dy++)
    for (let dx = -10; dx <= 10; dx++)
      if (dx || dy)
        districts.push({
          dx,
          dy,
          rank: dx * dx + dy * dy + seededValue(seed, dx, dy, 801),
        });
  districts.sort((a, b) => a.rank - b.rank);
  for (const { dx, dy } of districts) {
    if (templates.every((t) => (counts.get(t.id) ?? 0) >= t.maxCountPerWorld))
      break;
    const hx = districtOffset(seed, dx, dy, 201);
    const hy = districtOffset(seed, dx, dy, 202);
    const x = dx * SIDE + hx;
    const y = dy * SIDE + hy;
    const c = sampleClimate(seed, x, y, SURVIVAL_CAMP);
    const biome = classifySurvivalBiome(
      generation,
      c.elevation,
      c.temperature,
      c.moisture,
    );
    const options = templates.filter(
      (t) =>
        (counts.get(t.id) ?? 0) < t.maxCountPerWorld &&
        t.allowedBiomes.includes(biome) &&
        placed.every(
          (p) =>
            Math.hypot(x - p.x, y - p.y) >=
            Math.max(16, p.templateId === t.id ? t.minSpacingSameId : 0),
        ),
    );
    let attempt = 0;
    while (options.length && attempt < 4) {
      let roll =
        seededValue(seed, dx, dy, 810 + attempt++) *
        options.reduce((n, t) => n + t.weight, 0);
      const idx = options.findIndex((t) => {
        roll -= t.weight;
        return roll < 0;
      });
      const [choice] = options.splice(idx < 0 ? options.length - 1 : idx, 1);
      const p = placeEncounter(seed, dx, dy, hx, hy, choice, read, generation);
      if (!p) continue;
      placed.push(p);
      counts.set(choice.id, (counts.get(choice.id) ?? 0) + 1);
      break;
    }
  }
  const missed = templates.filter(
    (t) => (counts.get(t.id) ?? 0) < t.maxCountPerWorld,
  );
  if (missed.length)
    console.warn(
      "The surprises reached the maximum number of candidates and jumped over the remaining seats",
      seed,
      missed.map((t) => t.id),
    );
  return placed;
}
