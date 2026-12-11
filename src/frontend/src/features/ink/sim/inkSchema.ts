import {
  boolean,
  count,
  fields,
  nonnegative,
  positive,
  ratio,
  shape,
  string,
} from "@/core/schemaChecks";

export const inkStageSchema = shape({
  name: string,
  ...fields(
    "moveMult hungerDrainMult torchDrainMult fireSpreadMult lowpassHz",
    positive,
  ),
  heatSenseMult: ratio,
  hpDrainPerSec: nonnegative,
  ...fields(
    "regenBlocked waterFrozen coldFire burnImmune resistanceZero",
    boolean,
  ),
});

export const validateInkAbility = shape({
  stages: shape(fields("0 1 2 3 4", inkStageSchema)),
  limits: shape({
    ...fields(
      "paperLightSec paperLightRadiusTiles sealRadiusTiles reshapeCooldownSec stageStepCooldownSec paperSpeedMult inkSpeedMult frostSpikeIntervalSec erosionDurationSec backlashBaseSec",
      positive,
    ),
    ...fields(
      "reshapeRadiusTiles coarseReshapeRadiusTiles frostSpikeDamage cellsPerHpPenalty maxHpPenaltyPerCast minMaxHpFloor riftWoodReward",
      count,
    ),
    ...fields(
      "paperSoulDrainPerSec backlashPerStageSec coarseReshapeHpCost coarseReshapeHungerCost",
      nonnegative,
    ),
    ...fields(
      "polarityThreshold erosionSpeedMult backlashSpeedMult riftTorchRestoreRatio riposteTorchRestoreRatio",
      ratio,
    ),
  }),
  gesture: shape({
    ...fields("adventureRate survivalRate minScore", ratio),
    ...fields(
      "holdSec maxRealSec minStrokePx slashWidthTiles slashDamage slashKnockback circleKnockback clearSec sealSec sealDamage sealKnockback",
      positive,
    ),
    ...fields(
      "maxReachTiles slashLengthTiles sealRadiusTiles sealNearTiles sealBonusTiles",
      count,
    ),
  }),
  resonance: shape({
    ...fields(
      "absorbReduction absorbRiftCharge chainLootBonusPerLevel burstRiftCharge perfectReduction perfectRiftCharge",
      ratio,
    ),
    ...fields(
      "paperGraceSec breakDamageMultiplier breakKnockbackMultiplier chainDecaySec burstDamage burstRangeTiles burstPierceWidthTiles perfectWindowSec eliteSwapSec",
      positive,
    ),
    ...fields("chainLength chainMaxLevel burstMaxTargets", count),
    absorbFuel: nonnegative,
    survival: shape({ enabled: boolean, eliteSwapSec: nonnegative }),
  }),
  tileBaseLuma: shape(
    fields("snow ice path floor fireBase door tree bog wall", ratio),
  ),
});
