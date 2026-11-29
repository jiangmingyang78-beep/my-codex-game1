import { difficultyModifiers } from "@/systems/combat/difficultyContracts";
import type { RunState, Systems } from "./types";

type RestorableStat = "hunger" | "light";

function availableRestorative(
  state: RunState,
  sys: Systems,
  stat: RestorableStat,
): string | null {
  const { data } = sys;
  const ids = data.balance.hero.quickUseItemIds;
  for (let i = 0; i < ids.length; i++) {
    const id = ids[i];
    if ((state.inventory[id] ?? 0) < 1) continue;
    const item = data.items.get(id);
    if (!item) continue;
    const effects = item.effects.filter((effect) => effect.trigger === "use");
    const restores = effects.some(
      (effect) =>
        effect.type === "restore_stat" &&
        effect.stat === stat &&
        effect.amount > 0,
    );
    // Do not nudge players into consuming an item with a drawback or a separate use restriction.
    const unsafe = effects.some(
      (effect) =>
        effect.type === "restore_stat" &&
        (effect.amount < 0 || effect.requiresBelowMax),
    );
    if (restores && !unsafe) return `Use ${item.name} (slot ${i + 1}).`;
  }
  return null;
}

/** UI-only thresholds; the existing zero-stat damage rules are unchanged. */
export function buildSurvivalWarnings(state: RunState, sys: Systems) {
  const { hero } = state;
  const { stats } = sys.data.balance;
  const coldContract =
    difficultyModifiers(state).extinguishedDamageIntervalSec !== null;
  return {
    hunger:
      hero.hunger <= stats.hunger.max * 0.25
        ? `${hero.hunger <= 0 ? "Starving" : "Low fullness"}: ${availableRestorative(state, sys, "hunger") ?? "Look for berries or cook food."}`
        : "",
    torch:
      (state.phase === "night" || coldContract) &&
      !hero.inFire &&
      hero.light <= stats.light.max * 0.2
        ? `${hero.light <= 0 ? "Torch out" : "Low torchlight"}: ${hero.light <= 0 && coldContract ? "Losing health. " : ""}${availableRestorative(state, sys, "light") ?? "Get to a lit campfire or relay."}`
        : "",
  };
}
