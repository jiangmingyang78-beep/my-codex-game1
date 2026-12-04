import rules from "@/data/survival_balance.json";

const { limits, thermal } = rules;
const clamp = (value: number, max: number) => Math.max(0, Math.min(max, value));

export function heatFromCarriedItems(
  state: { temperature: number; warmCharge: number; coldCharge: number },
  inventory: Readonly<Record<string, number>>,
  air: number,
  heat: number,
  dt: number,
  coldChargeRate: number,
): number {
  if (!inventory[thermal.warmItem]) state.warmCharge = 0;
  else if (heat > 0)
    state.warmCharge = clamp(
      state.warmCharge + heat * thermal.warmChargePerSec * dt,
      thermal.chargeMax,
    );
  const coldRate =
    air < thermal.coldChargeBelow
      ? Math.max(coldChargeRate, thermal.coldChargePerSec)
      : coldChargeRate;
  if (!inventory[thermal.coldItem]) state.coldCharge = 0;
  else if (coldRate > 0)
    state.coldCharge = clamp(
      state.coldCharge + coldRate * dt,
      thermal.chargeMax,
    );
  if (
    state.temperature < limits.comfort &&
    air < limits.neutralAir &&
    heat === 0
  ) {
    const released = Math.min(state.warmCharge, thermal.releasePerSec * dt);
    state.warmCharge -= released;
    return (thermal.exchangeBonus * released) / (thermal.releasePerSec * dt);
  }
  if (
    !coldChargeRate &&
    state.temperature > limits.comfort &&
    air > limits.neutralAir
  ) {
    const released = Math.min(state.coldCharge, thermal.releasePerSec * dt);
    state.coldCharge -= released;
    return (-thermal.exchangeBonus * released) / (thermal.releasePerSec * dt);
  }
  return 0;
}
