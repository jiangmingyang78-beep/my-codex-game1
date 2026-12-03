import type { DataIssues } from "./dataIssues";
import { index, reference } from "./dataReferences";
import type {
  EncounterRewardDef,
  EnemyDef,
  ItemDef,
  RecipeDef,
} from "./dataTypes";
import type { dataFiles } from "./gameData";
import type { CampfireEventDef, LootTableDef, TileId } from "./registryTypes";
import { invalid } from "./schemaChecks";

export function buildRegistries(
  files: Pick<typeof dataFiles, "tiles" | "campfireEvents" | "iceFishingLoot">,
  enemies: readonly EnemyDef[],
  rewards: readonly EncounterRewardDef[],
  issues: DataIssues,
) {
  const usedCodes = new Set<number>();
  const tiles = new Map(
    (Object.keys(files.tiles) as TileId[]).map((id) => {
      const code = files.tiles[id];
      if (usedCodes.has(code))
        issues.check(() =>
          invalid(`tiles.json.${id}`, `duplicate tile code ${code}`),
        );
      usedCodes.add(code);
      return [id, { id, code }];
    }),
  );
  const events = index(
    files.campfireEvents.nodes as CampfireEventDef[],
    (event) => event.id,
    "campfireEvents.json.nodes",
    "id",
    issues.report,
  );
  const lootTables = new Map<string, LootTableDef>();
  for (const enemy of enemies) {
    const id = `enemy:${enemy.id}`;
    lootTables.set(id, { id, kind: "independent", entries: enemy.drops });
  }
  for (const encounter of rewards) {
    const id = `encounter:${encounter.encounterId}`;
    lootTables.set(id, { id, kind: "independent", entries: encounter.drops });
  }
  lootTables.set("iceFishing", {
    id: "iceFishing",
    kind: "weighted",
    entries: files.iceFishingLoot.catches.map(({ item, weight, note }) => ({
      itemId: item,
      weight,
      note,
    })),
  });
  return { tiles, events, lootTables };
}

export function validateRecipeItems(
  recipes: readonly RecipeDef[],
  items: ReadonlyMap<string, ItemDef>,
  issues: DataIssues,
): void {
  recipes.forEach(({ inputs, output, unlockOnPickup }, i) => {
    const path = `recipes.json.recipes[${i}]`;
    for (const id of Object.keys(inputs))
      issues.check(() => reference(items, id, `${path}.inputs.${id}`));
    if (output.type === "item")
      issues.check(() => reference(items, output.id, `${path}.output.id`));
    unlockOnPickup?.forEach((id, j) =>
      issues.check(() => reference(items, id, `${path}.unlockOnPickup[${j}]`)),
    );
  });
}
