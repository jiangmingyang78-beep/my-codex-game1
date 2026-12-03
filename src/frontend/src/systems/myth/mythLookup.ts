import type { LookupIndex } from "@/core/lookupIndex";
import events from "@/data/mythEvents.json";
import trees from "@/data/mythTrees.json";

export function indexMythSources(
  index: LookupIndex,
  treeIds: ReadonlySet<string>,
  encounterIds: ReadonlySet<string>,
): void {
  for (const tree of trees) {
    if (!treeIds.has(tree.id)) continue;
    if (tree.seedItemId)
      index.usage(tree.seedItemId, { kind: "Planting", label: tree.name });
    for (const drop of tree.drops)
      index.source(drop.itemId, {
        kind: "Harvest",
        label: tree.name,
        amount: drop.count,
        chance: drop.probability,
      });
    if (tree.effect.offering)
      index.usage(tree.effect.offering, {
        kind: "Tree offering",
        label: tree.name,
      });
  }
  for (const event of events) {
    if (!event.rewards || !encounterIds.has(event.id)) continue;
    for (const reward of event.rewards)
      index.source(reward.itemId, {
        kind: "Encounter reward",
        label: event.name,
        amount: reward.count,
        chance: reward.probability,
      });
  }
}
