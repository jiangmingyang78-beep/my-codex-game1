import {
  type Check,
  count,
  list,
  number,
  positive,
  ratio,
  shape,
  string,
  variant,
} from "../schemaChecks";

export function mythFacilitySchema(named: Record<string, Check>) {
  return list(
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
  );
}
