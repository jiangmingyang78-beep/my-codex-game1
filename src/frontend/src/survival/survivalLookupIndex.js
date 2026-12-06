import { bundleMilestones } from "../core/bundleMilestoneSystem.ts";
import { loadDataFiles } from "../core/gameData.ts";
import { LookupIndex } from "../core/lookupIndex.ts";
import { folkloreEncounterIds } from "../systems/myth/mythEncounters.ts";
import { indexMythSources } from "../systems/myth/mythState.ts";
import { sacredTree } from "../systems/myth/sacredTrees.ts";
import {
  campProjectEffects,
  campProjects,
  hearth,
} from "../systems/survival/campProjects.ts";
import { facilities } from "../systems/survival/facilities.ts";
import { survivalEnemyLoot } from "../systems/survival/frontierEcology.ts";

export function createSurvivalLookupIndex(run) {
  const index = new LookupIndex();
  const { enemies, plants, iceFishingLoot, encounters } = loadDataFiles();
  const { stockLabels, plans, recipes, technologies, survivalStockKey } = run;
  for (const [id, recipe] of Object.entries(recipes)) {
    if (!recipe.machineOnly)
      index.recipe(stockLabels[id], recipe.cost, { [id]: recipe.count });
  }
  for (const [id, plan] of Object.entries(plans)) {
    index.recipe(plan.name, plan.cost, {}, "Blueprint");
    if (plan.alternative)
      index.recipe(plan.name, plan.alternative, {}, "Alternative blueprint");
    const def = facilities[id];
    if (def?.kind === "process") {
      const recipe = recipes[def.recipe];
      for (const cost of [recipe.cost, ...(recipe.alternatives ?? [])])
        index.recipe(
          plan.name,
          cost,
          { [def.recipe]: recipe.count },
          "Automatic processing",
        );
    }
  }
  for (const tech of Object.values(technologies))
    index.recipe(tech.name, tech.cost, {}, "Research");
  for (const project of Object.values(campProjects))
    index.recipe(project.name, project.cost, {}, "Camp project");
  for (const group of bundleMilestones.groups) {
    for (const bundle of group.bundles) {
      const label = `${group.name} / ${bundle.name} · Choose ${bundle.choose}`;
      index.recipe(label, bundle.items, bundle.reward, "Collection bundle");
    }
  }
  for (const route of campProjectEffects.supplyRoutes) {
    for (const tier of route.tiers) {
      for (const order of tier)
        index.recipe(
          `${route.name} · ${order.name}`,
          order.cost,
          order.reward,
          "Supply order",
        );
    }
  }
  for (const [id, reward] of Object.entries(iceFishingLoot.exchanges)) {
    index.recipe(stockLabels[id], { [id]: 1 }, reward, "Fishing exchange");
  }
  for (const [id, fuel] of Object.entries(hearth.fuelValues))
    index.fuel(id, run.camp.name, fuel);
  for (const enemy of enemies.enemies) {
    if (enemy.scope === "shared" && enemy.seedType !== "warden_phase") {
      index.enemy(enemy.id, enemy.name, survivalEnemyLoot(enemy.maxHp).rows);
    }
  }
  for (const [id, provision] of Object.entries(run.provisions)) {
    if (provision.hunger)
      index.usage(id, {
        kind: "Fullness restored",
        label: stockLabels[id],
        amount: provision.hunger,
      });
    if (provision.health)
      index.usage(id, {
        kind: "Health restored",
        label: stockLabels[id],
        amount: provision.health,
      });
    if (provision.warmth)
      index.usage(id, {
        kind: "Warmth duration (s)",
        label: stockLabels[id],
        amount: provision.warmth,
      });
  }
  for (const plant of plants.plants) {
    if (sacredTree(plant.id)) continue;
    const seed = survivalStockKey(plant.seedItemId);
    const yields = [
      ...plant.drops,
      ...(plant.stumpDrops ?? []),
      ...(plant.digDrops ?? []),
    ];
    index.usage(seed, {
      kind: "Planting",
      label: plant.name,
      items: plant.drops.map((d) => ({
        id: survivalStockKey(d.itemId),
        count: d.min,
      })),
      tone: "gain",
    });
    for (const drop of yields) {
      index.source(survivalStockKey(drop.itemId), {
        kind: "Harvest",
        label: plant.name,
        amount: drop.min,
        maxAmount: drop.max,
        chance: drop.probability,
        items: [{ id: seed, count: 1 }],
        tone: "cost",
      });
    }
  }
  const fishingWeight = iceFishingLoot.catches.reduce(
    (sum, entry) => sum + entry.weight,
    0,
  );
  for (const entry of iceFishingLoot.catches) {
    index.source(entry.item, {
      kind: "Fishing",
      label: stockLabels[entry.item],
      chance: entry.weight / fishingWeight,
    });
  }
  for (const [id, plant] of Object.entries(run.wildPlants)) {
    index.source(id, { kind: "Forage", label: plant.name });
  }
  for (const [id, ore] of Object.entries(run.oreTypes)) {
    index.source(id, { kind: "Mining", label: ore.name });
  }
  for (const [i, tile] of run.terrainContent.entries()) {
    const harvest = run.harvestResource(i);
    if (harvest)
      index.source(harvest.product, {
        kind: "Gathering",
        label: tile.name,
        amount: harvest.count,
      });
  }
  indexMythSources(
    index,
    new Set(plants.plants.map((plant) => plant.id)),
    new Set([
      ...folkloreEncounterIds,
      ...encounters.setPieces.map((site) => site.id),
    ]),
  );
  return index;
}

export function survivalLookupName(run, id) {
  return id === "healing_pickup"
    ? run.contentEntry("pickup", "heal").name
    : (run.stockLabels[id] ?? run.contentById.get(id)?.name ?? id);
}
