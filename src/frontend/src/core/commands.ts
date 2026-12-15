import { chooseAdventureBoon } from "@/systems/combat/adventureBoonRewards";
import { craft } from "@/systems/crafting";
import { skipEternalPrep } from "@/systems/eternal/eternalDirector";
import {
  setAllEquipment,
  setLoadoutMode,
  toggleEquipment,
} from "@/systems/eternal/eternalLoadout";
import { consumeItem } from "@/systems/inventory";
import { interact } from "@/systems/world/interact";
import { debugAction, devSpawnEnemy } from "./debugActions";
import { simFeatures } from "./features/featureRegistry";
import type { Command, GameEvent, RunState, Systems } from "./types";

export function applyCommand(
  state: RunState,
  sys: Systems,
  cmd: Command,
  events: GameEvent[],
) {
  const owned = simFeatures.applyCommand(state, sys, cmd, events);
  if (owned) return owned;
  // A feature command whose feature is not registered: nothing handles it.
  if (!("id" in cmd)) return { ok: false };
  const { type, id } = cmd;
  switch (type) {
    case "debug":
      return {
        ok:
          (import.meta.env.DEV || import.meta.env.SSR) &&
          debugAction(state, sys, id, events),
      };
    case "debugSpawn":
      return {
        ok:
          (import.meta.env.DEV || import.meta.env.SSR) &&
          devSpawnEnemy(state, sys, id),
      };
    case "craft":
    case "craftBatch":
      events.push(...craft(state, sys, id, type === "craftBatch").events);
      break;
    case "use":
      events.push(...consumeItem(state, sys, id).events);
      break;
    case "interact":
      events.push(...interact(state, sys, id).events);
      break;
    case "boon":
      events.push(...chooseAdventureBoon(state, sys, id));
      break;
    case "read":
      return { ok: state.unreadRecipeIds.delete(id) };
    case "equip":
      return toggleEquipment(state, sys, id);
    case "loadout":
      return setLoadoutMode(state, sys, id === "free" ? "free" : "standard");
    case "allGear":
      return setAllEquipment(state, sys, id === "all");
    case "startCombat":
      skipEternalPrep(state);
      break;
  }
  return { ok: true };
}

export function runCommands(
  state: RunState,
  sys: Systems,
  commands: readonly Command[],
  events: GameEvent[],
) {
  for (const cmd of commands) {
    if (state.status !== "playing") return;
    applyCommand(state, sys, cmd, events);
  }
}
