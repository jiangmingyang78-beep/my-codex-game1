import type { GameData } from "./dataTypes";
import { invalid } from "./schemaChecks";

export function validateLoreReferences(
  lore: GameData["lore"],
  regions: GameData["regions"],
) {
  for (const id of regions.keys())
    if (!Object.hasOwn(lore.regionToasts, id))
      invalid(`lore.json.regionToasts.${id}`, "missing region toast");
}

export function validateAdventureHeroReferences({
  defaultHeroId,
  heroes,
  items,
}: Pick<GameData, "defaultHeroId" | "heroes" | "items">) {
  if (heroes.get(defaultHeroId)?.unlock.type !== "default")
    invalid("heroes.json.defaultHeroId", "default hero is locked");
  [...heroes.values()].forEach((hero, i) => {
    for (const [id, count] of Object.entries(hero.startingInventory))
      if (count > (items.get(id)?.maxStack ?? 0))
        invalid(
          `heroes.json.heroes[${i}].startingInventory.${id}`,
          "exceeds maxStack",
        );
  });
}

export function validateAdventureWorldReferences({
  balance,
  regionList,
  enemies,
}: Pick<GameData, "balance" | "regionList" | "enemies">) {
  for (const [key, s] of Object.entries(balance.stats))
    if (s.initial > s.max)
      invalid(`balance.json.stats.${key}.initial`, "exceeds max");
  regionList.forEach((region, i) => {
    const path = `regions.json.regions[${i}]`;
    for (const group of ["residentSpawns", "nightSpawns"] as const)
      region[group].forEach((spawn, j) => {
        if (!enemies.get(spawn.enemyId)?.regionIds.includes(region.id))
          invalid(
            `${path}.${group}[${j}].enemyId`,
            `enemy is not allowed in ${region.id}`,
          );
      });
    region.storyProps?.forEach((prop, j) => {
      const field = `${path}.storyProps[${j}]`;
      if (prop.tileX >= balance.world.widthTiles)
        invalid(`${field}.tileX`, "outside world");
      if (prop.tileY >= balance.world.heightTiles)
        invalid(`${field}.tileY`, "outside world");
    });
  });
}
