import { canRestoreSanity } from "../core/survivalCouplingSystem.ts";
import { useHotProvision as applyHotProvision } from "../systems/survival.ts";
import { MAX_HP } from "./config.js";

const eat = { label: "Eat", receipt: "Ate" };
const drink = { label: "Drink", receipt: "Drank" };
const medicine = { label: "Use", receipt: "Used" };

export function provisionAction(id, health) {
  if (id === "pineTea" || id === "winterleafInfusion") return drink;
  return health ? medicine : eat;
}

export function provisionProblem(provision, survival, player, id) {
  if (
    canRestoreSanity(survival.survivalCondition, id) ||
    (provision.health && player.hp < MAX_HP) ||
    (provision.hunger && survival.hunger < 100)
  )
    return "";
  if (provision.warmth) {
    if (survival.age + provision.warmth > (survival.warmUntil ?? 0)) return "";
    const recovered = {
      hunger: survival.hunger,
      temperature: survival.temperature,
      shivering: survival.shivering,
      warmRestSec: survival.warmRestSec,
    };
    applyHotProvision(recovered, survival.cozyMode);
    if (
      recovered.hunger > survival.hunger ||
      recovered.temperature > survival.temperature ||
      (survival.shivering && !recovered.shivering)
    )
      return "";
    return "This item would not improve your health, fullness or warmth.";
  }
  if (provision.health && provision.hunger)
    return "Health and Fullness are already full.";
  return provision.health
    ? "Health is already full."
    : "Fullness is already full.";
}
