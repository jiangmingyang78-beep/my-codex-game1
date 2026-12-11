import { canRestoreSanity } from "../core/survivalCouplingSystem.ts";
import { useHotProvision as applyHotProvision } from "../systems/survival.ts";
import { survivalInkMaxHp } from "./survivalInkHealth.js";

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
    (provision.health && player.hp < survivalInkMaxHp(survival)) ||
    (provision.hunger && survival.hunger < 100)
  )
    return "";
  if (provision.warmth) {
    const warmUntil = survival.warmUntil ?? 0;
    if (survival.age + provision.warmth > warmUntil) return "";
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
    const seconds = Math.ceil(warmUntil - survival.age);
    return `No recovery. Cold resistance won't extend (${seconds} s left).`;
  }
  if (provision.health && provision.hunger)
    return "Health and Fullness are already full.";
  return provision.health
    ? "Health is already full."
    : "Fullness is already full.";
}
