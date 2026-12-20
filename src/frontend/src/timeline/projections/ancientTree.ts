import tree from "../../data/landmarks/ancientTree.json";
import type { Ecology } from "./futureEcology";

// futureEcology has already applied daily regrowth to valley cover.
export function ancientTree(
  ecology: Ecology,
  flags: { readonly ancientTree: boolean },
) {
  if (!flags.ancientTree) return null;
  const { cover } = ecology.zones.valley;
  const variant =
    cover < 50 ? "halfDry" : cover > 50 ? "seedlings" : "baseline";
  return {
    variant,
    mode: tree.mode,
    title: { ...tree.title },
    description: { ...tree[variant] },
  } as const;
}
