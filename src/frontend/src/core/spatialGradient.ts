import config from "@/data/spatialGradient.json";

type Point = Readonly<{ x: number; y: number }>;
type Span = Readonly<{ start: number; end: number }>;
type Mode = keyof typeof config.distance;
const unit = (value: number) => Math.max(0, Math.min(1, value));
const inverse = (value: number, span: Span) =>
  unit((value - span.start) / (span.end - span.start));
const lerp = (span: Span, progress: number) =>
  span.start + (span.end - span.start) * progress;
const lookup = (table: Readonly<Record<string, number>>, key: string) =>
  Object.hasOwn(table, key) ? table[key] : undefined;

/** Positions and safe origin are in tile units. A depth can raise the distance tier. */
export function spatialTier(
  at: Point,
  origin: Point,
  mode: Mode,
  depth = 0,
): number {
  const distance = Math.hypot(at.x - origin.x, at.y - origin.y);
  const progress = Math.max(
    inverse(distance, config.distance[mode]),
    inverse(depth, config.depth),
  );
  return lerp({ start: config.tier.min, end: config.tier.max }, progress);
}

export const regionDepth = (id: string) => lookup(config.regionDepth, id) ?? 0;

export function spatialScale(
  curve: keyof typeof config.curves,
  tier: number,
): number {
  const { min, max } = config.tier;
  return lerp(config.curves[curve], inverse(tier, { start: min, end: max }));
}

export function rarityWeight(
  id: string,
  tier: number,
  kind: "ore" | "loot",
): number {
  const oreRarity = lookup(config.oreRarity, id);
  const rarity =
    (kind === "ore"
      ? oreRarity
      : (lookup(config.lootRarity, id) ?? oreRarity)) ?? config.defaultRarity;
  return 1 + (spatialScale(kind, tier) - 1) * rarity;
}

/** Independent loot uses odds weighting. Impossible and guaranteed drops are invariant. */
export function lootProbability(
  probability: number,
  id: string,
  tier: number,
): number {
  const weighted = probability * rarityWeight(id, tier, "loot");
  return weighted / (1 - probability + weighted);
}

export function chooseOre(
  choices: readonly string[],
  roll: number,
  tier: number,
): string | null {
  if (roll >= config.oreChance) return null;
  return chooseOreByRarity(choices, roll / config.oreChance, tier);
}

/** Picks a mineral from an eligible vein using a normalized roll. */
export function chooseOreByRarity(
  choices: readonly string[],
  roll: number,
  tier: number,
): string | null {
  if (!choices.length) return null;
  const weights = choices.map((id) => rarityWeight(id, tier, "ore"));
  let threshold = roll * weights.reduce((sum, weight) => sum + weight, 0);
  for (const [i, id] of choices.entries()) {
    threshold -= weights[i];
    if (threshold < 0) return id;
  }
  return choices[choices.length - 1];
}
