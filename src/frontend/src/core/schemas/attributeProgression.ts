import {
  count,
  dict,
  fields,
  natural,
  nonnegative,
  number,
  optional,
  positive,
  ratio,
  shape,
  string,
} from "../schemaChecks";

const attributes = shape({
  ...fields("flammability conductivity moisture", ratio),
  hardness: nonnegative,
  temperature: number(),
  meltAt: optional(number()),
});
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
