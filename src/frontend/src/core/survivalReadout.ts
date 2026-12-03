import { type SurvivalCondition, thermalItems } from "./survivalCouplingSystem";

export function survivalReadout(
  state: SurvivalCondition,
  stock: Readonly<Record<string, number>>,
) {
  return {
    wetness: Math.round(state.wetness),
    temperature: Math.round(state.temperature),
    sanity: Math.round(state.sanity),
    tier: state.tier,
    warmCharge: stock[thermalItems.warm] ? Math.round(state.warmCharge) : null,
    coldCharge: stock[thermalItems.cold] ? Math.round(state.coldCharge) : null,
  };
}
