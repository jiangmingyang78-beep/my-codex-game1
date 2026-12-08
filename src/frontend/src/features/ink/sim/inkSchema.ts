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
  tileBaseLuma: shape(
    fields("snow ice path floor fireBase door tree bog wall", ratio),
  ),
});
