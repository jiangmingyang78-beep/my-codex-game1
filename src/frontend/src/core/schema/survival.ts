import {
  type Check,
  boolean,
  count,
  dict,
  list,
  natural,
  nonnegative,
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
const ids = list(string);
const stock = dict(count);
const named = { id: string, name: string };
const plantDrop = shape({
  itemId: string,
  min: natural,
  max: count,
  probability: ratio,
});
const condition: Check = (v, p) => {
  if (Object.hasOwn(record(v, p), "anyOf"))
    shape({ anyOf: list(condition, 1) })(v, p);
  else {
    const references = {
      itemId: optional(string),
      enemyId: optional(string),
      plantId: optional(string),
    };
    variant("event", {
      "resource.collected": { ...references, itemId: string },
      "item.picked": { ...references, itemId: string },
      "seal.collected": { ...references, pickupId: string },
      "enemy.defeated": { ...references, enemyId: string },
      "run.ended": {
        ...references,
        status: oneOf("won", "dead", "storm_lost"),
      },
    })(v, p);
  }
};
export const survivalSchemas = {
  plants: shape({
    plants: list(
      shape({
        ...named,
        flammable: optional(boolean),
        seedItemId: string,
        harvestMode: oneOf("fell", "gather_regrow"),
        solid: boolean,
        chopHp: count,
        stageSec: list(positive, 2, 2),
        allowedTerrain: ids,
        stumpHp: optional(count),
        preferredWeather: optional(string),
        requiresNearWater: optional(boolean),
        heatGrowthBonus: optional(nonnegative),
        lightRadiusPx: optional(nonnegative),
        drops: list(plantDrop),
        stumpDrops: optional(list(plantDrop)),
        digDrops: optional(list(plantDrop)),
      }),
    ),
    fertilizers: dict(
      shape({
        instantGrowthSec: nonnegative,
        growthMult: positive,
        durationSec: positive,
        advanceFullStage: boolean,
        plotGrowthFraction: optional(ratio),
        frostProofSec: nonnegative,
      }),
    ),
  }),
  weather: shape({
    defaultWeatherId: string,
    transitionDurationSec: positive,
    weathers: list(
      shape({
        ...named,
        minDay: count,
        fireDecay: optional(positive),
        spreadMult: optional(ratio),
        snowfall: optional(nonnegative),
        winterShift: ratio,
        durationSec: list(positive, 2, 2),
        lightRadiusMult: positive,
        fireDrainMult: positive,
        moveSpeedMult: positive,
        plantGrowthMult: nonnegative,
        spawnRateMult: nonnegative,
        autoWater: boolean,
        particleKind: oneOf("none", "snow", "blizzard", "rain", "fog"),
        particleCount: natural,
        windX: number(),
        fallSpeed: nonnegative,
        fogAlpha: ratio,
        tintColor: list(number(0, 255, true), 3, 3),
        tintAlpha: ratio,
        transitions: dict(nonnegative),
      }),
    ),
  }),
  iceFishingLoot: shape({
    catches: list(
      shape({ item: string, weight: count, note: optional(boolean) }),
      1,
    ),
    exchanges: dict(stock),
  }),
  campfireEvents: shape({
    nodes: list(
      shape({
        id: string,
        kind: oneOf("memory", "traveler"),
        text: string,
        speaker: optional(string),
        when: optional(oneOf("night")),
      }),
      8,
      10,
    ),
  }),
  survivalRecipes: dict(
    shape({
      cost: stock,
      alternatives: optional(list(stock, 1)),
      machineOnly: optional(boolean),
      count,
      camp: optional(boolean),
      tech: optional(string),
      project: optional(string),
      unique: optional(boolean),
      metaUnlock: optional(string),
      learnAt: optional(string),
      provision: optional(shape({ hunger: count, warmth: positive })),
    }),
  ),
  survivalRhythm: shape({
    clock: shape({
      firstDayBonus: ratio,
      nightGrowthPerDay: ratio,
      maxWinterShift: ratio,
      duskShare: number(Number.EPSILON, 1 - Number.EPSILON),
      minDaylightShare: positive,
      coldGrowthPerDay: nonnegative,
      maxWinterCold: nonnegative,
      exposedNightHunger: nonnegative,
    }),
    raid: shape({
      arrivalFractions: list(number(0, 1 - Number.EPSILON), 1),
      warningMinSec: number(30, 45),
      warningMaxSec: number(30, 45),
      nearSec: positive,
      urgentSec: positive,
      toastMs: positive,
      budgetPerDay: nonnegative,
      budgetPerTier: nonnegative,
      maxBudget: count,
      retrySec: positive,
      spawnAttempts: count,
      heroAggroTiles: positive,
      siegeRangeTiles: positive,
      siegeFuelPerSec: nonnegative,
      ashBase: count,
      ashPerEnemy: nonnegative,
    }),
  }),
  survivalCatalog: dict(list(list(string, 4, 4))),
  survivalCampProjects: shape({
    projects: dict(
      shape({
        name: string,
        detail: string,
        cost: stock,
        tier: optional(count),
        requires: optional(ids),
        legacyCredit: optional(dict(string)),
        site: optional(oneOf("hearth")),
      }),
    ),
    hearth: shape({
      initialFuel: positive,
      capacity: positive,
      baseDrain: positive,
      baseRadiusPx: positive,
      windPenaltyFraction: ratio,
      shelteredRadiusMult: positive,
      fuelValues: dict(positive),
      autoFeedThreshold: positive,
      beaconOffsetTiles: list(number(), 2, 2),
      beaconRadiusTiles: positive,
      guardHalfAngleDeg: number(0, 180),
      stakeInnerTiles: positive,
      stakeOuterTiles: positive,
      stakeSpeedMult: ratio,
      stakeDamage: positive,
      stakeCooldownSec: positive,
      herbWarmthSec: positive,
      herbHealing: positive,
    }),
    supplyRoutes: list(
      shape({
        ...named,
        tiers: list(
          list(shape({ name: string, cost: stock, reward: stock }), 1),
          3,
          3,
        ),
      }),
      2,
      2,
    ),
    wellAutoRefillTiles: positive,
    restHungerSaved: natural,
    bonusEggs: natural,
  }),
  metaUnlocks: list(
    shape({
      id: string,
      sourceMode: oneOf("adventure"),
      targetMode: oneOf("survival"),
      targetType: oneOf("plan", "recipe"),
      targetKey: string,
      title: string,
      condition,
      hint: string,
    }),
  ),
};
