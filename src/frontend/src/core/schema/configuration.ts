import tuningSchema from "../../../public/survival-balance.schema.json";
import {
  BOON_MODIFIER_KEYS,
  BOON_OFFER_SIZE,
  BOON_WEIGHTS,
} from "../combatConstants";
import {
  boolean,
  count,
  dict,
  fields,
  invalid,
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
} from "../schemaChecks";
import { encounterSchema } from "./encounterPieces";
const ids = list(string);
const stats = { initial: nonnegative, max: positive };
export const configurationSchemas = {
  balance: shape({
    schemaVersion: count,
    world: shape({
      mapKey: string,
      ...fields(
        "widthTiles heightTiles tileSizePx logicalWidthPx logicalHeightPx",
        count,
      ),
    }),
    clock: shape(fields("daySec nightSec runLimitSec maxStepSec", positive)),
    starting: shape({ regionId: string, campLevel: count }),
    survival: shape(
      Object.fromEntries(
        Object.entries(tuningSchema.properties).map(([k, v]) => [
          k,
          k === "categoryCap"
            ? shape(fields("hostile elite neutral", natural))
            : "exclusiveMinimum" in v
              ? positive
              : nonnegative,
        ]),
      ),
    ),
    stats: shape({
      hp: shape({ ...stats, damageImmunitySec: nonnegative }),
      hunger: shape({
        ...stats,
        ...fields(
          "dayDrainPerMinute nightDrainPerMinute zeroDamage",
          nonnegative,
        ),
        zeroDamageIntervalSec: positive,
      }),
      light: shape({
        ...stats,
        ...fields("nightDrainPerSec inFireRegenPerSec zeroDamage", nonnegative),
        zeroDamageIntervalSec: positive,
      }),
    }),
    hero: shape({
      ...fields(
        "moveSpeedPxPerSec interactRangeTiles attackDamage attackRangeTiles attackArcDegrees attackCooldownSec",
        positive,
      ),
      quickUseItemIds: ids,
    }),
    camp: shape({
      radiiTilesByLevel: dict(positive),
      relayRadiusTiles: positive,
    }),
    storage: shape({
      ...fields("runKey runBackupKey metaKey", string),
      autosaveIntervalSec: positive,
    }),
    limits: shape(
      fields(
        "activeEnemies activeProjectiles maxParticles reducedMotionMaxParticles",
        natural,
      ),
    ),
    meta: shape({ notes: list(shape({ id: string, trigger: string })) }),
  }),
  catalogDefinitions: shape({
    schemaVersion: count,
    ...fields(
      "itemIds recipeIds enemyIds regionIds heroIds plantIds weatherIds",
      ids,
    ),
    legacyAssetReferences: optional(
      list(shape(fields("itemId legacyContentId legacyKey", string))),
    ),
  }),
  encounters: shape({
    riposte: optional(
      shape({
        activeDefenseSec: optional(positive),
        postureBrokenSec: optional(nonnegative),
        postureDamageMult: optional(number(1)),
      }),
    ),
    setPieces: optional(list(encounterSchema)),
    waves: optional(
      shape({ count: optional(count), intervalSec: optional(positive) }),
    ),
    resources: optional(
      shape({
        renewalLimit: optional(natural),
        cooldownSec: optional(positive),
      }),
    ),
    dash: optional(
      shape({
        distanceTiles: optional(positive),
        cooldownSec: optional(positive),
      }),
    ),
    perception: optional(
      shape({
        aggroTiles: optional(nonnegative),
        leashTiles: optional(nonnegative),
      }),
    ),
    weights: optional(dict(nonnegative)),
  }),
};

const modifierShape = shape(
  Object.fromEntries(
    BOON_MODIFIER_KEYS.map((key) => [
      key,
      optional(key === "iceRiposteRadius" ? count : positive),
    ]),
  ),
);

export const emberBoonSchema = shape({
  boons: list(
    shape({
      id: string,
      name: string,
      desc: string,
      rarity: oneOf(...Object.keys(BOON_WEIGHTS)),
      tags: list(string, 1),
      modifiers(value, path) {
        modifierShape(value, path);
        if (!Object.keys(record(value, path)).length)
          invalid(path, "expected at least one modifier");
      },
    }),
    BOON_OFFER_SIZE,
  ),
});

const attributes = shape({
  ...fields("flammability conductivity moisture", ratio),
  hardness: nonnegative,
  temperature: number(),
  meltAt: optional(number()),
});
const chemistryMode = {
  activityRadiusTiles: number(1, 32, true),
  heatRadiusTiles: number(0, 4, true),
  maxCellsPerTick: number(8, 512, true),
  maxCrystals: number(1, 128, true),
  playerSpikeDamage: boolean,
};
const profileRefs = dict(string);
const span = shape({ start: nonnegative, end: positive });
const growth = shape({ start: number(1), end: number(1) });

export const attributeProgressionSchemas = {
  elementAttributes: shape({
    profiles: dict(attributes),
    adventureTiles: profileRefs,
    survivalTiles: profileRefs,
    objectKinds: profileRefs,
    nodeItems: profileRefs,
    minerals: profileRefs,
    interactionKinds: profileRefs,
    weatherMoisture: dict(ratio),
    rules: shape({
      ...fields(
        "wetSpread heatTransfer minimumWorkMultiplier meltwaterMoisture",
        ratio,
      ),
      wetExtinguish: number(Number.MIN_VALUE, 1),
      ...fields("fireTemperature workPowerExponent", positive),
    }),
    chemistry: shape({
      ...fields(
        "stepSec steamSec wetSec waterSec frostSec emberSec crystalSec crystalRestSec brittleSec pulseChillSec",
        number(Number.MIN_VALUE, 120),
      ),
      ...fields(
        "wetSlow eliteBrittleRatio crystalRiftCharge pulseSlow playerFrostSlow",
        ratio,
      ),
      ...fields("shatterMultiplier highHeat pulseDamage", positive),
      pulseRadiusTiles: number(1, 8),
      frostStage: number(2, 2, true),
      crystalStage: number(3, 3, true),
      crystalPolarity: oneOf("black", "white"),
      polarityStage: number(4, 4, true),
      adventure: shape(chemistryMode),
      survival: shape({
        ...chemistryMode,
        emberReward: count,
        quartzReward: count,
        meltwaterRefill: count,
      }),
    }),
    tools: shape(fields("hand axe pick copperPick", count)),
    ...fields(
      "fallbackProfile vegetationProfile snowProfile waterProfile",
      string,
    ),
  }),
  spatialGradient: shape({
    tier: shape({ min: count, max: count }),
    distance: shape({ adventure: span, survival: span }),
    depth: span,
    regionDepth: dict(natural),
    curves: shape(fields("health attack awareness ore loot", growth)),
    oreChance: number(Number.MIN_VALUE, 1),
    oreRarity: dict(ratio),
    lootRarity: dict(ratio),
    defaultRarity: ratio,
    compass: shape({
      itemId: string,
      title: string,
      feedbackRange: positive,
      falloff: positive,
    }),
    densityField: optional(
      shape({
        lowFrequency: number(0.001, 1),
        highFrequency: number(0.001, 1),
        highFrequencyWeight: number(0, 1),
        thresholdLow: number(0, 1),
        thresholdHigh: number(0, 1),
        minTreeSpacing: positive,
        maxTreeSpacing: positive,
        treePlacementBase: number(0, 1),
        oreClusterSeedOffset: natural,
        clusterThreshold: number(0, 1),
        minClusterSize: count,
        maxClusterSize: count,
        clusterFalloffRadius: count,
        landmarkProbability: number(0, 1),
        guaranteeBoost: number(0, 10),
        maxGuaranteeBoost: number(0, 100),
        edgeRubbleWeight: number(0, 1),
        visualHintRadius: count,
      }),
    ),
  }),
};
