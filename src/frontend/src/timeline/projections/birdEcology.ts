import bird from "../../data/forms/bird.json";
import type { FormDef } from "../formDef";
import { integer } from "../records";
import type { Ecology } from "./futureEcology";

const { form, combat } = bird;
if (
  form.physicsLayer !== "air" ||
  combat.attackKey !== false ||
  combat.damage !== false ||
  combat.drops !== false
)
  throw new Error("expected noncombat air bird");

export const birdForm: FormDef = { ...form, physicsLayer: form.physicsLayer };

// Future form only. Adventure's ambient birds have no role in this projection.
export function birdEcology(
  flags: { readonly bird: boolean },
  snapshot: Ecology,
) {
  if (!flags.bird) return null;
  const { cover } = snapshot.zones.valley;
  integer(cover, 0, 100);
  // Valley cover stands in for continuity until spatial canopy data exists.
  const migrationPath =
    cover >= 50
      ? (["ridge", "grove", "valley"] as const)
      : cover > 0
        ? (["ridge", "edge", "valley"] as const)
        : (["ridge", "valley"] as const);
  return {
    canopyContinuity: cover,
    migrationPath,
    visibleLandmarks: ["lighthouse", "stoneRing"],
  } as const;
}
