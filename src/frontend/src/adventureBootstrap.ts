import { loadGameData } from "./core/gameData";
import { loadWorldTuning } from "./game/dev/worldTuningHotReload";

export async function openAdventure() {
  const data = loadGameData();
  data.balance.survival = await loadWorldTuning();
  if (import.meta.env.DEV) await import("./game/dev/statefulHmr");
  return import("./App");
}
