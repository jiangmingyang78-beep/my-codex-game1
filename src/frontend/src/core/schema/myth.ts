import {
  type Check,
  boolean,
  count,
  invalid,
  list,
  natural,
  number,
  oneOf,
  optional,
  positive,
  ratio,
  record,
  shape,
  string,
  variant,
} from "../schemaChecks";

const id: Check = (value, path) => {
  if (typeof value !== "string" || !/^[a-z][a-z0-9_]*$/.test(value))
    invalid(path, "expected a lowercase identifier");
};
const named = { id, name: string, tradition: oneOf("cn", "in", "jp") };
const introducedIn = number(6, 6, true);
const drop = shape({ itemId: string, count, probability: ratio });
const treeEffect = shape({
  warmthRadius: optional(positive),
  meltRadius: optional(positive),
  wardRadius: optional(positive),
  sanityRadius: optional(positive),
  shelterRadius: optional(positive),
  ecologyRadius: optional(positive),
  minDistance: optional(count),
  maxDistance: optional(count),
  offering: optional(string),
  cropGrowthMultiplier: optional(positive),
  heat: optional(ratio),
  shadowSpeedMultiplier: optional(ratio),
  sanityRecovery: optional(positive),
  sanityStrainMultiplier: optional(ratio),
  airBonus: optional(positive),
  wildGrowthMultiplier: optional(positive),
  mistSpeedMultiplier: optional(ratio),
  loggingThreshold: optional(count),
  mistDays: optional(count),
});
const tree = { ...named, drops: list(drop), effect: treeEffect };
const event = {
  ...named,
  seasons: list(oneOf("mild", "winter", "summer", "monsoon"), 1, 4),
  hint: string,
};
const weatherEffect = shape({
  chance: ratio,
  durationSec: positive,
  cue: string,
  particle: oneOf("none", "rain", "snow"),
  particleCount: natural,
  tint: list(number(0, 255, true), 3, 3),
  tintAlpha: ratio,
  moisture: optional(ratio),
  fog: optional(ratio),
  snowfall: optional(ratio),
  fishingRate: optional(positive),
  growth: optional(positive),
  autoWater: optional(boolean),
  movement: optional(positive),
  sanityDrain: optional(positive),
});

const passive = oneOf("passive");
const active = oneOf("active");
const toggle = oneOf("toggle");
const ranks = number(1, 3, true);

const validateEncounter: Check = (value, path, report) => {
  const row = record(value, path);
  const site = row.trigger === "site";
  shape({
    ...event,
    kind: oneOf("encounter"),
    trigger: oneOf("site", "hearth", "water", "sunshower", "cold_wave"),
    settlement: oneOf(site ? "once" : "daily"),
    ...(site ? { introducedIn } : {}),
    rewards: list(drop, 1),
  })(value, path, report);
};

export const mythSchemas = {
  mythTrees: list(
    variant("establishment", {
      wild: {
        ...tree,
        biomes: list(number(0, 11, true), 1),
        seedItemId: id,
        introducedIn,
        spawnChance: optional(ratio),
        harvestDays: optional(count),
      },
      conversion: tree,
    }),
    1,
  ),
  mythEvents: list((value, path, report) => {
    if (record(value, path).kind === "encounter")
      validateEncounter(value, path, report);
    else
      shape({ ...event, kind: oneOf("weather"), effect: weatherEffect })(
        value,
        path,
        report,
      );
  }, 1),
  mythEquipment: list(
    variant("effect", {
      shadow_repulsion: {
        ...named,
        activation: passive,
        parameters: shape({
          shadowDamageMultiplier: positive,
          spawnMultiplier: ratio,
          knockbackMultiplier: positive,
        }),
      },
      fire_protection: {
        ...named,
        activation: passive,
        parameters: shape({ wetnessMultiplier: ratio, airBonus: positive }),
      },
      sure_footing: {
        ...named,
        activation: passive,
        parameters: shape({ dryingMultiplier: positive }),
      },
      sanity_protection: {
        ...named,
        activation: passive,
        parameters: shape({
          drainMultiplier: ratio,
          recoveryMultiplier: positive,
        }),
      },
      storm_charge: {
        ...named,
        activation: active,
        parameters: shape({
          maxCharges: ranks,
          chargeIntervalSec: positive,
          arcRadius: positive,
          arcDamage: positive,
        }),
      },
      weatherproof_light: {
        ...named,
        activation: toggle,
        parameters: shape({
          fuelItemId: string,
          fuelSec: positive,
          lightRadius: positive,
          dryingBonus: positive,
        }),
      },
      ghost_light: {
        ...named,
        activation: toggle,
        parameters: shape({ revealRadius: positive }),
      },
      gust: {
        ...named,
        activation: active,
        parameters: shape({
          cooldownSec: positive,
          hungerCost: positive,
          clearFogSec: positive,
          knockbackTiles: positive,
          rangeTiles: positive,
        }),
      },
      rain_bias: {
        ...named,
        activation: toggle,
        parameters: shape({ dryMultiplier: ratio, wetMultiplier: positive }),
      },
    }),
    1,
  ),
  mythFacilities: list(
    variant("kind", {
      shelter: {
        ...named,
        parameters: shape({
          radius: positive,
          heat: positive,
          buildHungerCost: count,
          emberDays: count,
          offerings: list(string, 1),
          offeringWarmth: positive,
          offeringSanity: positive,
        }),
      },
      firebreak: {
        ...named,
        parameters: shape({
          radius: positive,
          capacity: number(1, 3, true),
          refillIntervalSec: positive,
        }),
      },
      process: {
        ...named,
        parameters: shape({
          radius: positive,
          heat: ratio,
          sanityRecovery: positive,
        }),
      },
      water: {
        ...named,
        parameters: shape({
          radius: positive,
          vatRefillRadius: positive,
          chargeItemId: string,
          summerCooling: positive,
          chargePerSec: positive,
        }),
      },
      ward: {
        ...named,
        parameters: shape({
          radius: positive,
          minSpan: positive,
          maxSpan: positive,
          halfWidth: positive,
          durationDays: count,
          offering: string,
          speedMultiplier: ratio,
          damagePerSec: positive,
        }),
      },
    }),
    1,
  ),
};
