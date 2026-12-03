import balance from "@/data/balance.json";
import { resolveSurvivalTuning } from "@/systems/survivalOverrides";

export async function loadSurvivalTuning(
  request = globalThis.fetch,
  url = "/survival-balance.json",
) {
  const fallback = { ...balance.survival };
  try {
    const response = await request(url, { cache: "no-store" });
    return response.ok
      ? resolveSurvivalTuning(balance.survival, await response.json())
      : fallback;
  } catch {
    return fallback;
  }
}
