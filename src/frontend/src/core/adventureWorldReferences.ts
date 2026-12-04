import { keys, reference, refs } from "./dataReferences";
import type {
  BalanceData,
  GameData,
  RecipeDef,
  RegionsFile,
} from "./dataTypes";
import { invalid } from "./schemaChecks";

export function validateLoreReferences(
  lore: GameData["lore"],
  balance: BalanceData,
  legacyAssets: readonly { itemId: string }[] | undefined,
  regions: GameData["regions"],
  items: GameData["items"],
) {
  keys(regions, lore.regionToasts, "lore.json.regionToasts");
  for (const id of regions.keys())
    if (!Object.hasOwn(lore.regionToasts, id))
      invalid(`lore.json.regionToasts.${id}`, "missing region toast");
  for (const { id } of balance.meta.notes)
    if (!Object.hasOwn(lore.campNotes, id))
      invalid(`lore.json.campNotes.${id}`, "missing note");
  legacyAssets?.forEach((a, i) =>
    reference(
      items,
      a.itemId,
      `catalogDefinitions.json.legacyAssetReferences[${i}].itemId`,
    ),
  );
}

export function validateAdventureHeroReferences({
  defaultHeroId,
  heroes,
  items,
  enemies,
}: Pick<GameData, "defaultHeroId" | "heroes" | "items" | "enemies">) {
  reference(heroes, defaultHeroId, "heroes.json.defaultHeroId");
  if (heroes.get(defaultHeroId)?.unlock.type !== "default")
    invalid("heroes.json.defaultHeroId", "default hero is locked");
  [...heroes.values()].forEach((h, i) => {
    const p = `heroes.json.heroes[${i}]`;
    keys(items, h.startingInventory, `${p}.startingInventory`);
    for (const [id, n] of Object.entries(h.startingInventory))
      if (n > (items.get(id)?.maxStack ?? 0))
        invalid(`${p}.startingInventory.${id}`, "exceeds maxStack");
    if (h.unlock.type === "boss_defeated")
      reference(enemies, h.unlock.enemyId, `${p}.unlock.enemyId`);
  });
}

type WorldReferences = Pick<
  GameData,
  "encounters" | "enemies" | "heroes" | "items" | "recipes" | "regions"
> & {
  balance: BalanceData;
  regionsFile: RegionsFile;
  recipeList: readonly RecipeDef[];
  pickups: Set<string>;
  encounterWeights: Readonly<Record<string, number>>;
};

export function validateAdventureWorldReferences({
  balance,
  regionsFile,
  recipeList,
  pickups,
  encounterWeights,
  encounters,
  enemies,
  heroes,
  items,
  recipes,
  regions,
}: WorldReferences) {
  const { regions: regionList, worldObjects, dawnRenewal } = regionsFile;
  refs(
    items,
    balance.hero.quickUseItemIds,
    "balance.json.hero.quickUseItemIds",
  );
  reference(
    regions,
    balance.starting.regionId,
    "balance.json.starting.regionId",
  );
  for (const [key, s] of Object.entries(balance.stats))
    if (s.initial > s.max)
      invalid(`balance.json.stats.${key}.initial`, "exceeds max");
  recipeList.forEach((r, i) => {
    const p = `recipes.json.recipes[${i}]`;
    if (r.stationId !== worldObjects.mainCampfireId)
      invalid(`${p}.stationId`, "unknown crafting station");
    for (const project of r.unlockOnCampProject ?? []) {
      if (
        recipes.get(project)?.output.type !== "camp_level" &&
        !regionList.some((r) => r.relaySocketId === project)
      )
        invalid(`${p}.unlockOnCampProject`, `unknown camp upgrade ${project}`);
    }
  });
  refs(
    items,
    dawnRenewal.renewableItemIds,
    "regions.json.dawnRenewal.renewableItemIds",
  );
  regionList.forEach((r, i) => {
    const p = `regions.json.regions[${i}]`;
    keys(items, r.minimumStartingSupply, `${p}.minimumStartingSupply`);
    if (r.encounterId !== null)
      reference(encounters, r.encounterId, `${p}.encounterId`);
    for (const group of ["residentSpawns", "nightSpawns"] as const)
      r[group].forEach((s, j) => {
        const path = `${p}.${group}[${j}].enemyId`;
        reference(enemies, s.enemyId, path);
        if (!enemies.get(s.enemyId)?.regionIds.includes(r.id))
          invalid(path, `enemy is not allowed in ${r.id}`);
      });
    r.storyProps?.forEach((prop, j) => {
      const path = `${p}.storyProps[${j}]`;
      if (prop.heroToasts) keys(heroes, prop.heroToasts, `${path}.heroToasts`);
      if (prop.tileX >= balance.world.widthTiles)
        invalid(`${path}.tileX`, "outside world");
      if (prop.tileY >= balance.world.heightTiles)
        invalid(`${path}.tileY`, "outside world");
      if (prop.rewardItem) {
        reference(items, prop.rewardItem.itemId, `${path}.rewardItem.itemId`);
        if (pickups.has(prop.rewardItem.pickupId))
          invalid(`${path}.rewardItem.pickupId`, "duplicate pickup");
        pickups.add(prop.rewardItem.pickupId);
      }
    });
  });
  regionList.forEach((r, i) =>
    refs(
      pickups,
      r.entry.requiredPickupIds,
      `regions.json.regions[${i}].entry.requiredPickupIds`,
    ),
  );
  keys(regions, encounterWeights, "encounters.json.weights");
}
