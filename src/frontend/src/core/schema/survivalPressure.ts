import type balance from "@/data/survival_balance.json";
import {
  type Check,
  count,
  dict,
  fields,
  invalid,
  list,
  nonnegative,
  number,
  oneOf,
  positive,
  ratio,
  shape,
  string,
} from "../schemaChecks";

const schedule = { firstDay: count, intervalDays: count };
const message = {
  name: string,
  preparation: string,
  cue: oneOf("raidWind", "coldWarning", "stormWarning"),
};
const hazard = shape({ ...message, weatherId: string, airDelta: number() });
const rawBalance = shape({
  limits: shape({
    max: number(100, 100),
    neutralAir: positive,
    ...fields("comfort heatStress coldStress safeHeatTarget", number(0, 100)),
    ...fields(
      "nightAirLoss weatherAirLoss airToBody heatBoost protectedBoost",
      nonnegative,
    ),
    groundInfluence: ratio,
  }),
  wetness: shape({
    ...fields(
      "rainPerSec groundPerSec dryPerSec fireDryPerSec coolingMultiplier coldTargetLoss toolSlowdown",
      nonnegative,
    ),
    soilThreshold: number(0, 0.99),
  }),
  temperature: shape({
    exchangePerSec: positive,
    fireExchangePerSec: positive,
    movementPenalty: number(0, 0.9),
    hungerStressMultiplier: number(1, 5),
  }),
  sanity: shape({
    thresholds: list(number(1, 99), 3, 3),
    hysteresis: nonnegative,
    darkSky: number(0, 15),
    wetThreshold: number(0, 100),
    lowHungerAt: number(0, 100),
    ...fields(
      "darkPerSec wetPerSec elitePerSec lowHungerPerSec dayRecovery fireRecovery",
      nonnegative,
    ),
    eliteRangeTiles: positive,
    eliteHp: positive,
    shelterHeat: ratio,
    damageSeverity: list(number(0, 0.9), 4, 4),
    whisperCue: oneOf("sanityWhisper"),
    foods: dict(number(0, 100)),
  }),
  thermal: shape({
    warmItem: string,
    coldItem: string,
    coldChargeBelow: number(),
    ...fields(
      "chargeMax warmChargePerSec coldChargePerSec releasePerSec exchangeBonus furnaceRadiusTiles",
      positive,
    ),
    furnaceStrength: ratio,
  }),
  cycle: shape({
    warningDays: number(1, 2, true),
    raid: shape(schedule),
    disaster: shape({
      ...schedule,
      strikeStart: ratio,
      strikeEnd: ratio,
      strikes: number(1, 10, true),
      searchRadiusTiles: number(1, 32, true),
      weather: list(oneOf("cold_wave", "thunderstorm"), 1),
    }),
    seasons: list(
      shape({
        id: string,
        name: string,
        days: count,
        air: number(),
        rain: positive,
        growth: positive,
      }),
      3,
    ),
    hazards: shape({ cold_wave: hazard, thunderstorm: hazard }),
    raidWarning: shape(message),
  }),
});

export const survivalBalanceSchema: Check = (value, path) => {
  rawBalance(value, path);
  const { limits, sanity, thermal, cycle } = value as typeof balance;
  const [high, mid, low] = sanity.thresholds;
  if (!(high > mid && mid > low && high + sanity.hysteresis <= limits.max))
    invalid(
      `${path}.sanity.thresholds`,
      "expected three decreasing recoverable thresholds",
    );
  if (
    !(
      limits.coldStress < limits.comfort &&
      limits.comfort <= limits.safeHeatTarget &&
      limits.safeHeatTarget < limits.heatStress
    )
  )
    invalid(
      `${path}.limits`,
      "expected cold stress < comfort <= safe heat < heat stress",
    );
  if (thermal.warmItem === thermal.coldItem)
    invalid(`${path}.thermal`, "warm and cold items must be different");
  if (
    !(
      cycle.raid.firstDay > cycle.warningDays &&
      cycle.raid.intervalDays > cycle.warningDays &&
      cycle.disaster.firstDay > cycle.warningDays &&
      cycle.disaster.intervalDays > cycle.warningDays
    )
  )
    invalid(`${path}.cycle`, "each track needs time for a full warning");
  if (!(cycle.disaster.strikeStart < cycle.disaster.strikeEnd))
    invalid(`${path}.cycle.disaster`, "expected increasing strike window");
};
