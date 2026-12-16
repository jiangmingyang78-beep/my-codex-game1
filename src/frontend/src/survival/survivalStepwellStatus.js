import { climateForDay } from "../core/cyclePressureSystem.ts";
import { thermalItems } from "../core/survivalCouplingSystem.ts";
import balance from "../data/survival_balance.json";
import { ritualRadius } from "../systems/myth/ritualFacilities.ts";
import { survivalCellCoordinates } from "../systems/survival/survivalBiomes.ts";
import { SIZE } from "./config.js";

export function survivalStepwellStatus(run, id) {
  if (climateForDay(run.dailyClock.day).season.id !== "summer")
    return "Available in summer";
  const { stock, survivalCondition } = run.survival;
  if (!(stock[thermalItems.cold] > 0)) return "Carry a Frost Crystal";
  const [x, y] = survivalCellCoordinates(id);
  const dx = run.player.x / SIZE - 0.5 - x;
  const dy = run.player.y / SIZE - 0.5 - y;
  const radius = ritualRadius("baoli_stepwell");
  if (dx ** 2 + dy ** 2 > radius ** 2) return `Move within ${radius} tiles`;
  const { coldCharge } = survivalCondition;
  const { chargeMax } = balance.thermal;
  return coldCharge >= chargeMax
    ? "Frost Crystal fully charged"
    : `Recharging a carried Frost Crystal · ${Math.floor((coldCharge * 100) / chargeMax)}%`;
}
