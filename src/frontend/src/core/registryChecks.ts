import { index } from "./dataReferences";
import type { EncounterRewardDef, EnemyDef } from "./dataTypes";
import type { dataFiles } from "./gameData";
import type { CampfireEventDef, LootTableDef, TileId } from "./itemTypes";

export function buildRegistries(
  files: Pick<typeof dataFiles, "tiles" | "campfireEvents" | "iceFishingLoot">,
  enemies: readonly EnemyDef[],
  rewards: readonly EncounterRewardDef[],
) {
  const tiles = new Map(
    (Object.keys(files.tiles) as TileId[]).map((id) => [
      id,
      { id, code: files.tiles[id] },
    ]),
  );
  const events = index(
    files.campfireEvents.nodes as CampfireEventDef[],
    (event) => event.id,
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
