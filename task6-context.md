This file is a merged representation of a subset of the codebase, containing specifically included files, combined into a single document by Repomix.

<file_summary>
This section contains a summary of this file.

<purpose>
This file contains a packed representation of a subset of the repository's contents that is considered the most important context.
It is designed to be easily consumable by AI systems for analysis, code review,
or other automated processes.
</purpose>

<file_format>
The content is organized as follows:
1. This summary section
2. Repository information
3. Directory structure
4. Repository files (if enabled)
5. Multiple file entries, each consisting of:
  - File path as an attribute
  - Full contents of the file
</file_format>

<usage_guidelines>
- This file should be treated as read-only. Any changes should be made to the
  original repository files, not this packed version.
- When processing this file, use the file path to distinguish
  between different files in the repository.
- Be aware that this file may contain sensitive information. Handle it with
  the same level of security as you would the original repository.
</usage_guidelines>

<notes>
- Some files may have been excluded based on .gitignore rules and Repomix's configuration
- Binary files are not included in this packed representation. Please refer to the Repository Structure section for a complete list of file paths, including binary files
- Only files matching these patterns are included: .dependency-cruiser.cjs, src/frontend/src/core/gameData.ts, src/frontend/src/core/dataValidator.ts, src/frontend/src/core/schemas/encounterPieces.ts, src/frontend/src/systems/combat/enemyValidation.ts, src/frontend/src/systems/survival/encounterCatalog.ts, src/frontend/src/entities/adventureSpecialEnemies.ts, src/frontend/src/core/snapshotReaders.ts, src/frontend/src/systems/itemEffects.ts
- Files matching patterns in .gitignore are excluded
- Files matching default ignore patterns are excluded
- Files are sorted by Git change count (files with more changes are at the bottom)
</notes>

</file_summary>

<directory_structure>
src/
  frontend/
    src/
      core/
        schemas/
          encounterPieces.ts
        dataValidator.ts
        gameData.ts
        snapshotReaders.ts
      entities/
        adventureSpecialEnemies.ts
      systems/
        combat/
          enemyValidation.ts
        survival/
          encounterCatalog.ts
        itemEffects.ts
.dependency-cruiser.cjs
</directory_structure>

<files>
This section contains the contents of the repository's files.

<file path="src/frontend/src/systems/combat/enemyValidation.ts">
import type {
  AttackMove,
  EncounterRewardDef,
  EnemyAttack,
  EnemyDef,
  EnemyPhaseStage,
  ItemDef,
} from "@/core/dataTypes";
import { invalid, positive } from "@/core/schemaChecks";

export function validateEnemyDrops(
  enemies: readonly EnemyDef[],
  encounters: readonly EncounterRewardDef[],
  items: ReadonlyMap<string, ItemDef>,
) {
  const fixed = new Set<string>();
  for (const [group, rows] of [
    ["enemies", enemies],
    ["encounterRewards", encounters],
  ] as const) {
    rows.forEach((source, i) =>
      source.drops.forEach((drop, j) => {
        const path = `enemies.json.${group}[${i}].drops[${j}]`;
        const item = items.get(drop.itemId);
        if (!item) invalid(`${path}.itemId`, `unknown item ${drop.itemId}`);
        if (
          !Number.isSafeInteger(drop.count) ||
          drop.count < 1 ||
          drop.count > item.maxStack
        )
          invalid(`${path}.count`, "invalid stack size");
        if (
          !Number.isFinite(drop.probability) ||
          drop.probability < 0 ||
          drop.probability > 1
        )
          invalid(`${path}.probability`, "expected 0..1");
        if ((drop.oncePerRun === true) !== Boolean(drop.pickupId))
          invalid(`${path}.oncePerRun`, "must match presence of pickupId");
        if (item.type === "quest" && (!drop.pickupId || drop.probability !== 1))
          invalid(
            path + (drop.pickupId ? ".probability" : ".pickupId"),
            "quest drop must be guaranteed and identifiable",
          );
        if (drop.pickupId) {
          if (fixed.has(drop.pickupId))
            invalid(`${path}.pickupId`, `duplicate pickup ${drop.pickupId}`);
          fixed.add(drop.pickupId);
        }
      }),
    );
  }
  return fixed;
}

const seedFields = {
  lunge: ["triggerTiles", "distanceTiles", "dashDurationSec", "recoverSec"],
  stalk_melee: ["reachTiles", "cooldownSec"],
  ranged_telegraph: ["preferredTiles", "cooldownSec"],
} as const;
function checkAttack(
  type: EnemyPhaseStage["seedType"],
  attack: EnemyAttack | undefined,
  path: string,
) {
  if (!attack) invalid(path, "missing seed attack");
  for (const key of ["windupSec", ...seedFields[type]] as const)
    positive(attack[key], `${path}.${key}`);
  if (
    type === "ranged_telegraph" &&
    attack.mode !== "aoe" &&
    attack.mode !== "projectile"
  )
    invalid(`${path}.mode`, "expected aoe or projectile");
}
function checkLegacyMove(move: EnemyAttack, path: string) {
  const fields: Record<AttackMove["type"], readonly (keyof AttackMove)[]> = {
    lunge: ["distanceTiles", "travelSec"],
    charge: ["distanceTiles", "travelSec"],
    sweep: ["activeSec", "rangeTiles", "arcDegrees"],
    projectile: ["projectileSpeedPxPerSec", "projectileLifetimeSec"],
  };
  if (!move.type || !Object.hasOwn(fields, move.type))
    invalid(`${path}.type`, "invalid legacy move");
  for (const key of [
    "windupSec",
    "recoverySec",
    "triggerRangeTiles",
    ...fields[move.type as AttackMove["type"]],
  ] as const)
    positive(move[key], `${path}.${key}`);
}
export function validateEnemySeeds(enemies: readonly EnemyDef[]) {
  enemies.forEach((enemy, i) => {
    const p = `enemies.json.enemies[${i}]`;
    if (enemy.seedType === "warden_phase") {
      if (!enemy.phases?.length) invalid(`${p}.phases`, "missing boss phases");
      enemy.phases.forEach((stage, j, stages) => {
        const path = `${p}.phases[${j}]`;
        if (
          j === 0
            ? stage.hpThreshold !== 1
            : stage.hpThreshold <= 0 ||
              stage.hpThreshold >= stages[j - 1].hpThreshold
        )
          invalid(`${path}.hpThreshold`, "thresholds must descend from 1");
        checkAttack(
          stage.seedType,
          { ...enemy.attack, ...stage.overrides?.attack },
          `${path}.overrides.attack`,
        );
      });
    } else if (enemy.seedType)
      checkAttack(enemy.seedType, enemy.attack, `${p}.attack`);
    else if (enemy.attack?.type === "alternating") {
      if (!enemy.attack.moves?.length)
        invalid(`${p}.attack.moves`, "missing moves");
      enemy.attack.moves.forEach((move, j) =>
        checkLegacyMove(move, `${p}.attack.moves[${j}]`),
      );
    } else {
      if (!enemy.attack) invalid(`${p}.attack`, "missing attack");
      checkLegacyMove(enemy.attack, `${p}.attack`);
    }
  });
}
</file>

<file path="src/frontend/src/core/schemas/encounterPieces.ts">
import { resolveEncounter } from "@/systems/survival/encounterCatalog";
import type {
  EncounterSetPieceSchema,
  StampableSetPiece,
} from "@/systems/world/setPieceStamp";
import {
  boolean,
  count,
  fields,
  invalid,
  list,
  natural,
  nonnegative,
  number,
  oneOf,
  optional,
  positive,
  ratio,
  shape,
  string,
} from "../schemaChecks";

const coordinate = fields("x y", natural);
const stampFields = {
  footprint: shape(fields("w h", number(1, 15, true))),
  tiles: list(string, 1, 15),
  props: list(
    shape({
      ...coordinate,
      kind: oneOf(
        "logs",
        "furnace",
        "snare",
        "kiln",
        "sled",
        "ice_chest",
        "lantern",
        "monolith",
        "spring",
      ),
      interactive: boolean,
    }),
    1,
  ),
  entities: list(
    shape({ ...coordinate, kind: oneOf("plant", "enemy"), ref: string }),
  ),
};
export const encounterSchema = shape({
  ...stampFields,
  id: string,
  name: string,
  allowedBiomes: list(number(0, 8, true), 1, 9),
  minDistanceFromCamp: nonnegative,
  minSpacingSameId: nonnegative,
  maxCountPerWorld: number(1, 64, true),
  weight: positive,
  lootTable: list(shape({ itemId: string, count, probability: ratio })),
  triggerEvent: shape({
    kind: oneOf("cache", "trap", "ambush", "heal"),
    message: string,
  }),
  ldtkLevelRef: optional(string),
  rotate: optional(boolean),
  mirror: optional(boolean),
  color: string,
  icon: list(string, 5, 5),
});
export function validateEncounterReferences(
  pieces: readonly EncounterSetPieceSchema[],
  items: ReadonlyMap<string, unknown>,
  stock: ReadonlySet<string>,
  enemies: ReadonlyMap<string, { scope?: string; seedType?: string }>,
  plants: ReadonlyMap<string, { solid: boolean }>,
) {
  const ids = new Set<string>();
  pieces.forEach((p, i) => {
    const path = `encounters.json.setPieces[${i}]`;
    if (!/^[a-z][a-z0-9_]*$/.test(p.id) || ids.has(p.id))
      invalid(`${path}.id`, "invalid or duplicate identifier");
    ids.add(p.id);
    if (
      !/^#[a-f0-9]{6}$/i.test(p.color) ||
      p.icon.some((row) => !/^([.#]){5}$/.test(row))
    )
      invalid(`${path}.icon`, "invalid pixel art");
    function geometry(stamp: StampableSetPiece) {
      const { w, h } = stamp.footprint;
      if (
        stamp.tiles.length !== h ||
        stamp.tiles.some((row) => row.length !== w || !/^[0-9]+$/.test(row))
      )
        invalid(`${path}.tiles`, "invalid grid");
      if (stamp.props.filter((prop) => prop.interactive).length !== 1)
        invalid(`${path}.props`, "expected one interactive prop");
      const occupied = new Set<string>();
      for (const [group, entries] of [
        ["props", stamp.props],
        ["entities", stamp.entities],
      ] as const) {
        entries.forEach((a, j) => {
          const key = `${a.x},${a.y}`;
          const field = `${path}.${group}[${j}]`;
          if (
            !Number.isInteger(a.x) ||
            !Number.isInteger(a.y) ||
            a.x < 0 ||
            a.y < 0 ||
            a.x >= w ||
            a.y >= h ||
            occupied.has(key)
          )
            invalid(field, "invalid or occupied cell");
          occupied.add(key);
          if ("ref" in a) {
            if (a.kind === "plant" && !plants.has(a.ref))
              invalid(`${field}.ref`, "unknown plant");
            if (
              a.kind === "enemy" &&
              (enemies.get(a.ref)?.scope !== "shared" ||
                enemies.get(a.ref)?.seedType === "warden_phase")
            )
              invalid(`${field}.ref`, "expected survival enemy");
          }
        });
      }
    }
    geometry(p);
    if (p.ldtkLevelRef) {
      try {
        const resolved = resolveEncounter(p);
        encounterSchema(resolved, path);
        geometry(resolved);
      } catch (e) {
        invalid(`${path}.ldtkLevelRef`, String(e));
      }
    }
    p.lootTable.forEach((entry, j) => {
      if (!items.has(entry.itemId) || !stock.has(entry.itemId))
        invalid(`${path}.lootTable[${j}].itemId`, "unknown survival item");
    });
  });
}
</file>

<file path="src/frontend/src/systems/itemEffects.ts">
import type { GameData, ItemEffect } from "@/core/dataTypes";
import { getHero } from "@/core/gameData";
import type { Inventory } from "@/core/types";

type OwnedStat = Extract<ItemEffect, { type: "add_owned_stat" }>["stat"];

type FastEffect = "light_radius_multiplier" | "periodic_block";
const equipmentIndex = new WeakMap<
  GameData["items"],
  Map<FastEffect, string | null>
>();

/** The catalog is read-only; a null entry keeps inventory traversal order for multi-item effects. */
function effectOwner(data: GameData, type: FastEffect) {
  let index = equipmentIndex.get(data.items);
  if (!index) {
    index = new Map();
    for (const [id, item] of data.items) {
      for (const effect of item.effects) {
        const kind = effect.type;
        if (kind !== "light_radius_multiplier" && kind !== "periodic_block")
          continue;
        const old = index.get(kind);
        if (old === undefined) index.set(kind, id);
        else if (old !== id) index.set(kind, null);
      }
    }
    equipmentIndex.set(data.items, index);
  }
  return index.get(type);
}

const noEntries: readonly (readonly [string, number])[] = [];
function relevantInventory(
  data: GameData,
  inventory: Inventory,
  type: FastEffect,
): readonly (readonly [string, number])[] {
  const id = effectOwner(data, type);
  if (id === null) return Object.entries(inventory);
  if (
    id === undefined ||
    !Object.prototype.propertyIsEnumerable.call(inventory, id)
  )
    return noEntries;
  return [[id, inventory[id]]];
}

export function ownedStatBonus(
  data: GameData,
  inventory: Inventory,
  stat: OwnedStat,
): number {
  let bonus = 0;
  for (const [id, count] of Object.entries(inventory)) {
    if (count <= 0) continue;
    for (const effect of data.items.get(id)?.effects ?? []) {
      if (effect.type === "add_owned_stat" && effect.stat === stat)
        bonus += effect.value;
    }
  }
  return bonus;
}

export function heroMaxHp(
  data: GameData,
  inventory: Inventory,
  heroId?: string,
): number {
  return (
    data.balance.stats.hp.max +
    (getHero(data, heroId).traits.maxHpDelta ?? 0) +
    ownedStatBonus(data, inventory, "maxHp")
  );
}

export function heroLightRadiusMultiplier(
  data: GameData,
  inventory: Inventory,
  heroId?: string,
): number {
  let multiplier = getHero(data, heroId).traits.lightRadiusMult ?? 1;
  for (const [id, count] of relevantInventory(
    data,
    inventory,
    "light_radius_multiplier",
  )) {
    if (count <= 0) continue;
    for (const effect of data.items.get(id)?.effects ?? []) {
      if (effect.type === "light_radius_multiplier")
        multiplier *= effect.multiplier;
    }
  }
  return multiplier;
}

/** Shortest periodic block cooldown among owned equipment, or null if none is owned. */
export function bucklerBlockCooldown(
  data: GameData,
  inventory: Inventory,
): number | null {
  let best: number | null = null;
  for (const [id, count] of relevantInventory(
    data,
    inventory,
    "periodic_block",
  )) {
    if (count <= 0) continue;
    for (const effect of data.items.get(id)?.effects ?? []) {
      if (effect.type === "periodic_block") {
        best =
          best === null
            ? effect.cooldownSec
            : Math.min(best, effect.cooldownSec);
      }
    }
  }
  return best;
}

export function heroMoveSpeedMultiplier(
  data: GameData,
  inventory: Inventory,
): number {
  return 1 + ownedStatBonus(data, inventory, "moveSpeedBonus");
}
</file>

<file path="src/frontend/src/core/dataValidator.ts">
import { listAdventureSpecialIds } from "@/entities/adventureSpecialEnemies";
import type { DifficultyContract } from "@/systems/combat/difficultyContracts";
import type { EmberBoon } from "@/systems/combat/emberBoons";
import {
  validateEnemyDrops,
  validateEnemySeeds,
} from "@/systems/combat/enemyValidation";
import { catalogIds, index, keys, reference, refs } from "./dataReferences";
import { schemas } from "./dataSchemas";
import type {
  BalanceData,
  CatalogDefinitions,
  EncounterRewardDef,
  EnemyDef,
  GameData,
  HeroDef,
  ItemDef,
  RecipeDef,
  RegionsFile,
} from "./dataTypes";
import type { dataFiles } from "./gameData";
import { invalid } from "./schemaChecks";
import { validateEncounterReferences } from "./schemas/encounterPieces";
import { validateSurvivalReferences } from "./survivalDataValidator";

type RawFiles = typeof dataFiles;
type Files = Omit<
  RawFiles,
  | "items"
  | "recipes"
  | "regions"
  | "heroes"
  | "enemies"
  | "emberBoons"
  | "difficultyContracts"
> & {
  items: { items: ItemDef[] };
  emberBoons: { boons: EmberBoon[] };
  difficultyContracts: { contracts: DifficultyContract[] };
  recipes: { recipes: RecipeDef[] };
  regions: RegionsFile;
  heroes: { heroes: HeroDef[]; defaultHeroId: string };
  enemies: { enemies: EnemyDef[]; encounterRewards: EncounterRewardDef[] };
};
type Inputs = Record<keyof Files, unknown>;
export function validateGameData(input: Inputs): GameData {
  // Check raw JSON before reading a field or publishing a runtime index.
  for (const file of Object.keys(schemas) as (keyof Files)[])
    schemas[file](input[file], `${file}.json`);
  const files = input as Files;
  index(
    files.campfireEvents.nodes,
    (node) => node.id,
    "campfireEvents.json.nodes",
  );
  const balance = files.balance as BalanceData;
  const ring = balance.survival;
  if (
    !(
      ring.minSpawnRadius < ring.maxSpawnRadius &&
      ring.maxSpawnRadius < ring.despawnRadius
    )
  )
    invalid(
      "balance.json.survival",
      "expected minSpawnRadius < maxSpawnRadius < despawnRadius",
    );
  const catalog: CatalogDefinitions = files.catalogDefinitions;
  const itemList = files.items.items;
  const recipeList = files.recipes.recipes;
  const { regions: regionList, worldObjects, dawnRenewal } = files.regions;
  const enemyList = files.enemies.enemies.map((enemy) => ({
    ...enemy,
    attack: enemy.attack ?? {},
  }));
  const rewards = files.enemies.encounterRewards;
  const items = index(itemList, (r) => r.id, "items.json.items");
  const recipes = index(recipeList, (r) => r.id, "recipes.json.recipes");
  const enemies = index(enemyList, (r) => r.id, "enemies.json.enemies");
  const encounters = index(
    rewards,
    (r) => r.encounterId,
    "enemies.json.encounterRewards",
    "encounterId",
  );
  const regions = index(regionList, (r) => r.id, "regions.json.regions");
  const heroes = index(files.heroes.heroes, (r) => r.id, "heroes.json.heroes");
  const plants = index(files.plants.plants, (r) => r.id, "plants.json.plants");
  const stock = new Set(
    Object.values(files.survivalCatalog)
      .flat()
      .filter((row) => row[1] === "stock")
      .map((row) => row[2]),
  );
  validateEncounterReferences(
    files.encounters.setPieces ?? [],
    items,
    stock,
    enemies,
    plants,
  );
  const weather = index(
    files.weather.weathers,
    (r) => r.id,
    "weather.json.weathers",
  );
  for (const [field, table] of [
    ["itemIds", items],
    ["recipeIds", recipes],
    ["enemyIds", enemies],
    ["regionIds", regions],
    ["heroIds", heroes],
    ["plantIds", plants],
    ["weatherIds", weather],
  ] as const)
    catalogIds(catalog[field], table, field);

  const pickups = validateEnemyDrops(enemyList, rewards, items);
  validateEnemySeeds(enemyList);
  const specialIds = new Set(listAdventureSpecialIds());
  enemyList.forEach((e, i) => {
    const path = `enemies.json.enemies[${i}]`;
    refs(regions, e.regionIds, `${path}.regionIds`);
    if (e.specialKey) reference(specialIds, e.specialKey, `${path}.specialKey`);
  });
  rewards.forEach((r, i) => {
    const p = `enemies.json.encounterRewards[${i}]`;
    reference(regions, r.regionId, `${p}.regionId`);
    r.members.forEach((m, j) =>
      reference(enemies, m.enemyId, `${p}.members[${j}].enemyId`),
    );
  });
  const { defaultHeroId } = files.heroes;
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
  const lore = files.lore;
  keys(regions, lore.regionToasts, "lore.json.regionToasts");
  for (const id of regions.keys())
    if (!Object.hasOwn(lore.regionToasts, id))
      invalid(`lore.json.regionToasts.${id}`, "missing region toast");
  for (const { id } of balance.meta.notes)
    if (!Object.hasOwn(lore.campNotes, id))
      invalid(`lore.json.campNotes.${id}`, "missing note");
  files.catalogDefinitions.legacyAssetReferences?.forEach((a, i) =>
    reference(
      items,
      a.itemId,
      `catalogDefinitions.json.legacyAssetReferences[${i}].itemId`,
    ),
  );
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
    if (r.unlockOnPickup) refs(items, r.unlockOnPickup, `${p}.unlockOnPickup`);
    for (const project of r.unlockOnCampProject ?? []) {
      if (
        recipes.get(project)?.output.type !== "camp_level" &&
        !regionList.some((r) => r.relaySocketId === project)
      )
        invalid(`${p}.unlockOnCampProject`, `unknown camp upgrade ${project}`);
    }
    keys(items, r.inputs, `${p}.inputs`);
    if (r.output.type === "item")
      reference(items, r.output.id, `${p}.output.id`);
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
  keys(
    regions,
    (files.encounters as { weights?: Record<string, number> }).weights ?? {},
    "encounters.json.weights",
  );
  validateSurvivalReferences(files, items, enemies, plants, weather, pickups);
  return {
    balance,
    difficultyContracts: index(
      files.difficultyContracts.contracts,
      (contract) => contract.id,
      "difficultyContracts.json.contracts",
    ),
    emberBoons: index(
      files.emberBoons.boons,
      (b) => b.id,
      "emberBoons.json.boons",
    ),
    catalog,
    items,
    itemList,
    recipes,
    recipeList,
    enemies,
    encounters,
    regions,
    regionList,
    heroes,
    defaultHeroId,
    lore,
    worldObjects,
    dawnRenewal,
    tileSize: balance.world.tileSizePx,
    relaySocketIds: regionList.flatMap((r) =>
      r.relaySocketId ? [r.relaySocketId] : [],
    ),
  };
}
</file>

<file path="src/frontend/src/systems/survival/encounterCatalog.ts">
import levels from "@/data/encounterLevels.json";
import config from "@/data/encounters.json";
import { type LdtkProjectJson, setPieceFromLdtk } from "../world/ldtkAdapter";
import type { EncounterSetPieceSchema } from "../world/setPieceStamp";

export const encounterTemplates: readonly EncounterSetPieceSchema[] =
  config.setPieces;
export const encounterById = new Map(encounterTemplates.map((p) => [p.id, p]));
export function resolveEncounter(
  piece: EncounterSetPieceSchema,
): EncounterSetPieceSchema {
  if (!piece.ldtkLevelRef) return piece;
  const stamp = setPieceFromLdtk(
    levels as unknown as LdtkProjectJson,
    piece.ldtkLevelRef,
  );
  if (
    stamp.footprint.w !== piece.footprint.w ||
    stamp.footprint.h !== piece.footprint.h
  )
    throw new Error(`The LTtk layout does not match the template: ${piece.id}`);
  return { ...piece, ...stamp };
}
</file>

<file path=".dependency-cruiser.cjs">
/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: "no-core-or-systems-to-engine",
      comment:
        "core/ and systems/ must stay independent of Phaser, React, UI components, and legacy survival/.",
      severity: "error",
      from: {
        path: "^src/frontend/src/(core|systems)/",
      },
      to: {
        path: "(^node_modules/(phaser|react|react-dom)/|^src/frontend/src/(components|survival)/)",
      },
    },
    {
      name: "no-core-or-systems-to-game",
      comment: "core/ and systems/ must not import game/.",
      severity: "error",
      from: {
        path: "^src/frontend/src/(core|systems)/",
      },
      to: {
        path: "^src/frontend/src/game/",
      },
    },
    {
      name: "no-systems-to-core-barrel-or-commands",
      comment:
        "systems/ must import core/ submodules directly instead of core/index.ts or core/commands.ts.",
      severity: "error",
      from: {
        path: "^src/frontend/src/systems/",
      },
      to: {
        path: "^src/frontend/src/core/(index\\.ts|commands\\.ts)$",
      },
    },
    {
      name: "no-vfx-or-entities-to-game",
      comment:
        "vfx/ and entities/ must not depend upward on game/.",
      severity: "error",
      from: {
        path: "^src/frontend/src/(vfx|entities)/",
      },
      to: {
        path: "^src/frontend/src/game/",
      },
    },
    {
      name: "warn-circular-runtime",
      comment:
        "Tracked P1/P2 debt: break the 17-file runtime cycle before upgrading to error.",
      severity: "warn",
      from: {
        path: "^src/frontend/src/",
      },
      to: {
        circular: true,
      },
    },
  ],
  options: {
    parser: "swc",
    doNotFollow: {
      path: "node_modules",
    },
    tsPreCompilationDeps: false,
    tsConfig: {
      fileName: "src/frontend/tsconfig.json",
    },
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default"],
      mainFields: ["module", "main", "types", "typings"],
    },
  },
};
</file>

<file path="src/frontend/src/core/gameData.ts">
import balance from "@/data/balance.json";
import campfireEvents from "@/data/campfireEvents.json";
import catalogDefinitions from "@/data/catalogDefinitions.json";
import difficultyContracts from "@/data/difficultyContracts.json";
import emberBoons from "@/data/emberBoons.json";
import encounters from "@/data/encounters.json";
import enemies from "@/data/enemies.json";
import heroes from "@/data/heroes.json";
import iceFishingLoot from "@/data/iceFishingLoot.json";
import items from "@/data/items.json";
import lore from "@/data/lore.json";
import metaUnlocks from "@/data/metaUnlocks.json";
import plants from "@/data/plants.json";
import recipes from "@/data/recipes.json";
import regions from "@/data/regions.json";
import survivalCampProjects from "@/data/survivalCampProjects.json";
import survivalCatalog from "@/data/survivalCatalog.json";
import survivalRecipes from "@/data/survivalRecipes.json";
import survivalRhythm from "@/data/survivalRhythm.json";
import weather from "@/data/weather.json";
import type { EnemyDef, GameData, HeroDef } from "./dataTypes";
import { validateGameData } from "./dataValidator";
import { playtestSaveGeneration, scopedSaveKey } from "./playtestSaveScope";

export const dataFiles = {
  balance,
  campfireEvents,
  catalogDefinitions,
  difficultyContracts,
  emberBoons,
  encounters,
  enemies,
  heroes,
  items,
  iceFishingLoot,
  lore,
  metaUnlocks,
  plants,
  recipes,
  regions,
  survivalCampProjects,
  survivalCatalog,
  survivalRecipes,
  survivalRhythm,
  weather,
};
export function buildGameData(): GameData {
  return validateGameData(dataFiles);
}

let cached: GameData | null = null;

/** Memoized game data; all systems read configuration through this object. */
export function loadGameData(): GameData {
  if (!cached) {
    const data = buildGameData();
    const { storage } = data.balance;
    cached =
      playtestSaveGeneration === null
        ? data
        : {
            ...data,
            balance: {
              ...data.balance,
              storage: {
                ...storage,
                runKey: scopedSaveKey(storage.runKey),
                runBackupKey: scopedSaveKey(storage.runBackupKey),
                metaKey: scopedSaveKey(storage.metaKey),
              },
            },
          };
  }
  return cached;
}

/** Raw mode-specific tables share the same startup consistency gate. */
export function loadDataFiles(): typeof dataFiles {
  loadGameData();
  return dataFiles;
}

export function getEnemy(data: GameData, enemyId: string): EnemyDef {
  const enemy = data.enemies.get(enemyId);
  if (!enemy) throw new Error(`Unknown enemy ${enemyId}`);
  return enemy;
}

export function itemName(data: GameData, itemId: string): string {
  return data.items.get(itemId)?.name ?? itemId;
}

export function getHero(
  data: Pick<GameData, "heroes" | "defaultHeroId">,
  heroId = data.defaultHeroId,
): HeroDef {
  const hero = data.heroes.get(heroId);
  if (!hero) throw new Error(`Unknown hero ${heroId}`);
  return hero;
}
</file>

<file path="src/frontend/src/core/snapshotReaders.ts">
import type { BossFsm, BossStrike } from "@/systems/combat/bossFsm";
import type { EmberBoonState } from "@/systems/combat/emberBoons";
import type { TensionState } from "@/systems/combat/tensionDirector";
import { heroMaxHp } from "@/systems/itemEffects";
import {
  BOON_OFFER_SIZE,
  BOON_SOURCES,
  BOSS_PHASES,
  TENSION_PHASES,
} from "./combatConstants";
import { SnapshotError, isRecord } from "./saveMigration";
import { type Rec, int, num, rec, str } from "./snapshotFields";
import type {
  BuffState,
  EnemyPhase,
  EnemyState,
  GroundLoot,
  HeroState,
  Inventory,
  ObjectChange,
  Projectile,
  RunState,
  Systems,
} from "./types";

const PHASES: readonly EnemyPhase[] = [
  "idle",
  "SKIRT_LIGHT",
  "chase",
  "windup",
  "attack",
  "recovery",
];

export function readHero(
  raw: unknown,
  sys: Systems,
  inventory: Inventory,
  heroId: string,
): HeroState {
  const h = rec(raw, "hero");
  const { stats } = sys.data.balance;
  return {
    x: num(h.x, "hero_x"),
    y: num(h.y, "hero_y"),
    facingX: num(h.facingX, "facing", -1, 1),
    facingY: num(h.facingY, "facing", -1, 1),
    hp: num(h.hp, "hp", 0, heroMaxHp(sys.data, inventory, heroId)),
    hunger: num(h.hunger, "hunger", 0, stats.hunger.max),
    light: num(h.light, "light", 0, stats.light.max),
    attackCooldownSec: num(h.attackCooldownSec ?? 0, "timer", 0, 60),
    attackAnimSec: num(h.attackAnimSec ?? 0, "timer", 0, 60),
    invulnerableSec: num(h.invulnerableSec ?? 0, "timer", 0, 60),
    hungerDamageSec: num(h.hungerDamageSec ?? 0, "timer", 0, 600),
    darknessDamageSec: num(h.darknessDamageSec ?? 0, "timer", 0, 600),
    inFire: h.inFire === true,
  };
}

// Previous releases allowed 30 of these drops. Existing excess stays usable.
const LEGACY_STACK_LIMIT = new Map([
  ["raw_meat", 30],
  ["pelt", 30],
  ["herb", 30],
]);

export function readInventory(raw: unknown, sys: Systems): Inventory {
  const out: Inventory = {};
  for (const [id, n] of Object.entries(rec(raw, "inventory"))) {
    const item = sys.data.items.get(id);
    if (!item) throw new SnapshotError("invalid_inventory_item");
    const count = int(
      n,
      "inventory_count",
      0,
      Math.max(item.maxStack, LEGACY_STACK_LIMIT.get(id) ?? 0),
    );
    if (count > 0) out[id] = count;
  }
  return out;
}

export function readChanges(raw: unknown): Record<string, ObjectChange> {
  const out: Record<string, ObjectChange> = {};
  for (const [id, v] of Object.entries(rec(raw, "changes"))) {
    const c = rec(v, "change");
    const change: ObjectChange = {};
    for (const key of ["gathered", "opened", "lit", "defeated"] as const)
      if (c[key] === true) change[key] = true;
    if (c.renewals !== undefined) change.renewals = int(c.renewals, "renewals");
    if (Object.hasOwn(c, "loot") && Object.keys(change).length === 0) continue;
    out[id] = change;
  }
  return out;
}

export function readEnemies(
  raw: unknown,
  sys: Systems,
): Record<string, EnemyState> {
  const out: Record<string, EnemyState> = {};
  for (const [id, v] of Object.entries(rec(raw, "enemies"))) {
    const e = rec(v, "enemy");
    const def = sys.data.enemies.get(str(e.enemyId, "enemy_id"));
    if (!def) throw new SnapshotError("invalid_enemy_id");
    const phase = PHASES.find((p) => p === e.phase);
    if (!phase) throw new SnapshotError("invalid_enemy_phase");
    out[id] = {
      id,
      enemyId: def.id,
      targetId: typeof e.targetId === "string" ? e.targetId : undefined,
      threatId: typeof e.threatId === "string" ? e.threatId : undefined,
      threatUntil: num(e.threatUntil ?? 0, "threat_time", 0),
      retreating: e.retreating === true,
      persistent:
        e.persistent === true || sys.world.spawns.has(String(e.spawnId)),
      taskLocked: e.taskLocked === true,
      playerInteracted: e.playerInteracted === true,
      boss: e.boss === true || Boolean(def.phases),
      category:
        e.category === "neutral" ||
        e.category === "elite" ||
        e.category === "hostile"
          ? e.category
          : undefined,
      spawnId: str(e.spawnId, "spawn_id"),
      homeX: num(e.homeX, "enemy_pos"),
      homeY: num(e.homeY, "enemy_pos"),
      x: num(e.x, "enemy_pos"),
      y: num(e.y, "enemy_pos"),
      hp: num(e.hp, "enemy_hp", Number.MIN_VALUE, def.maxHp),
      phase,
      phaseSec: num(e.phaseSec ?? 0, "enemy_timer", -10, 60),
      cooldownSec: num(e.cooldownSec ?? 0, "enemy_timer", 0, 60),
      dirX: num(e.dirX ?? 0, "enemy_dir", -1, 1),
      dirY: num(e.dirY ?? 1, "enemy_dir", -1, 1),
      moveIndex: int(e.moveIndex ?? 0, "enemy_move"),
      hitDone: e.hitDone === true,
      aimX: e.aimX === undefined ? undefined : num(e.aimX, "enemy_aim"),
      aimY: e.aimY === undefined ? undefined : num(e.aimY, "enemy_aim"),
      wardenPhase:
        e.wardenPhase === undefined
          ? undefined
          : int(e.wardenPhase, "warden_phase"),
      bossFsm:
        e.bossFsm === undefined
          ? undefined
          : readBossFsm(e.bossFsm, def.phases?.length ?? 1),
      hurtTimer: num(e.hurtTimer ?? 0, "enemy_hurt", 0, 1),
      knockbackTimer: num(e.knockbackTimer ?? 0, "enemy_knockback", 0, 1),
      knockbackVx: num(e.knockbackVx ?? 0, "enemy_knockback"),
      knockbackVy: num(e.knockbackVy ?? 0, "enemy_knockback"),
      nightRound:
        e.nightRound === null || e.nightRound === undefined
          ? null
          : int(e.nightRound, "night_round"),
    };
  }
  return out;
}

function readBossStrike(raw: unknown): BossStrike {
  const value = rec(raw, "boss_strike");
  return {
    cycle: int(value.cycle, "boss_cycle"),
    segment: int(value.segment, "boss_segment", 0, 2),
  };
}

function readBossFsm(raw: unknown, profiles: number): BossFsm {
  const value = rec(raw, "boss_fsm");
  const phase = BOSS_PHASES.find((p) => p === value.phase);
  const tier = value.tier;
  if (
    !phase ||
    (tier !== 1 && tier !== 2) ||
    typeof value.striking !== "boolean" ||
    (value.striking && phase !== "combo")
  )
    throw new SnapshotError("invalid_boss_fsm");
  const durationSec = num(value.durationSec, "boss_duration", 0, 60);
  return {
    ...readBossStrike(value),
    phase,
    tier,
    durationSec,
    remainingSec: num(value.remainingSec, "boss_remaining", 0, durationSec),
    striking: value.striking,
    parryMask: int(value.parryMask, "boss_parries", 0, 7),
    profile: int(value.profile, "boss_profile", 0, profiles - 1),
  };
}

export function readExtras(
  r: Rec,
  sys: Systems,
  collectedPickups: ReadonlySet<string>,
) {
  const projectiles: Projectile[] = (
    Array.isArray(r.projectiles) ? r.projectiles : []
  )
    .slice(0, sys.data.balance.limits.activeProjectiles)
    .map((v) => {
      const p = rec(v, "projectile");
      return {
        targetId: typeof p.targetId === "string" ? p.targetId : undefined,
        sourceId: typeof p.sourceId === "string" ? p.sourceId : undefined,
        bossStrike:
          p.bossStrike === undefined ? undefined : readBossStrike(p.bossStrike),
        id: str(p.id, "projectile"),
        x: num(p.x, "projectile"),
        y: num(p.y, "projectile"),
        vx: num(p.vx, "projectile"),
        vy: num(p.vy, "projectile"),
        lifeSec: num(p.lifeSec, "projectile", 0, 60),
        damage: int(p.damage, "projectile", 1, 9),
      };
    });
  const groundLoot: Record<string, GroundLoot> = {};
  for (const [id, v] of Object.entries(rec(r.groundLoot ?? {}, "loot"))) {
    const l = rec(v, "loot");
    const pickupId = typeof l.pickupId === "string" ? l.pickupId : null;
    if (pickupId && collectedPickups.has(pickupId)) continue;
    const lootId = pickupId ?? id;
    const item = sys.data.items.get(str(l.itemId, "loot_item"));
    if (!item) throw new SnapshotError("invalid_loot_item");
    groundLoot[lootId] = {
      id: lootId,
      itemId: item.id,
      count: int(l.count, "loot_count", 1, item.maxStack),
      x: num(l.x, "loot_pos"),
      y: num(l.y, "loot_pos"),
      pickupId,
      refusedNotified: false,
    };
  }
  const buffs: Record<string, BuffState> = {};
  for (const [id, v] of Object.entries(rec(r.buffs ?? {}, "buffs"))) {
    const b = rec(v, "buff");
    if (
      b.effect !== "night_light_drain_multiplier" &&
      b.effect !== "attack_speed_multiplier"
    )
      throw new SnapshotError("invalid_buff");
    buffs[id] = {
      effect: b.effect,
      multiplier:
        b.effect === "attack_speed_multiplier"
          ? num(b.multiplier, "buff", 1)
          : num(b.multiplier, "buff", 0.01, 1),
      remainingSec: num(b.remainingSec, "buff", 0.001, 3600),
    };
  }
  let nightRaid: RunState["nightRaid"] = null;
  if (isRecord(r.nightRaid)) {
    const n = r.nightRaid;
    nightRaid = {
      regionId: str(n.regionId, "raid"),
      round: int(n.round, "raid", 1),
      spawnedIds: Array.isArray(n.spawnedIds)
        ? n.spawnedIds.filter((s): s is string => typeof s === "string")
        : [],
    };
  }
  return {
    projectiles,
    groundLoot,
    buffs,
    nightRaid,
    ...(r.emberBoons === undefined
      ? {}
      : { emberBoons: readEmberBoons(r.emberBoons, sys) }),
    ...(r.tension === undefined
      ? {}
      : { tension: readTension(r.tension, sys) }),
  };
}

function readEmberBoons(raw: unknown, sys: Systems): EmberBoonState {
  const saved = rec(raw, "ember_boons");
  const catalog = sys.data.emberBoons;
  const ranks = Object.fromEntries(
    Object.entries(rec(saved.ranks, "boon_ranks")).map(([id, rank]) => {
      if (!catalog.has(id)) throw new SnapshotError("invalid_boon_id");
      return [id, int(rank, "boon_rank", 1)];
    }),
  );
  if (!Array.isArray(saved.offers))
    throw new SnapshotError("invalid_boon_offers");
  const offers = saved.offers.map((value) => {
    const offer = rec(value, "boon_offer");
    const source = BOON_SOURCES.find((s) => s === offer.source);
    if (
      !source ||
      !Array.isArray(offer.ids) ||
      offer.ids.length !== BOON_OFFER_SIZE
    )
      throw new SnapshotError("invalid_boon_offer");
    const ids = offer.ids.map((id) => str(id, "boon_id"));
    if (new Set(ids).size !== ids.length || ids.some((id) => !catalog.has(id)))
      throw new SnapshotError("invalid_boon_offer");
    return { source, ids };
  });
  return {
    ranks,
    offers,
    rngState: int(saved.rngState, "boon_rng", 0, 0xffffffff),
  };
}

function readTension(raw: unknown, sys: Systems): TensionState {
  const saved = rec(raw, "tension");
  const phase = TENSION_PHASES.find((p) => p === saved.phase);
  if (
    !phase ||
    !Array.isArray(saved.peakIds) ||
    saved.peakIds.length > sys.data.balance.limits.activeEnemies
  )
    throw new SnapshotError("invalid_tension");
  const peakIds = saved.peakIds.map((id) => str(id, "tension_enemy"));
  if (
    new Set(peakIds).size !== peakIds.length ||
    (phase === "peak") !== peakIds.length > 0
  )
    throw new SnapshotError("invalid_tension");
  return {
    phase,
    value: num(saved.value, "tension_value", 0, 1),
    timerSec: num(saved.timerSec, "tension_timer", 0, 3600),
    peakIds,
  };
}

export function pickupIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (id): id is string => typeof id === "string" && id.length > 0,
  );
}
</file>

<file path="src/frontend/src/entities/adventureSpecialEnemies.ts">
import type { EnemyDef } from "@/core/dataTypes";
import { EVT, makeEvent } from "@/core/events";
import type { EnemyState, GameEvent, RunState, Systems } from "@/core/types";

interface SpecialHitContext {
  state: RunState;
  sys: Systems;
  config: EnemyDef;
  events: GameEvent[];
  attackDirX: number;
  attackDirY: number;
}

interface SpecialHitDecision {
  blocked?: boolean;
  damage?: number;
  blockReason?: string;
}

interface SpecialUpdateContext {
  state: RunState;
  sys: Systems;
  config: EnemyDef;
  dt: number;
  distance: number;
  events: GameEvent[];
}

export interface AdventureSpecialBehavior {
  readonly id: string;
  isUnlocked?(enemy: EnemyState, state: RunState, sys: Systems): boolean;
  onBeforeHit?(
    enemy: EnemyState,
    incomingDamage: number,
    ctx: SpecialHitContext,
  ): SpecialHitDecision | undefined;
  onUpdate?(enemy: EnemyState, ctx: SpecialUpdateContext): boolean | undefined;
  onKilled?(
    enemy: EnemyState,
    state: RunState,
    sys: Systems,
    events: GameEvent[],
  ): void;
}

const registry = new Map<string, AdventureSpecialBehavior>();

function registerAdventureSpecial(b: AdventureSpecialBehavior): void {
  registry.set(b.id, b);
}

export function getAdventureSpecial(
  enemyId: string,
  specialKey?: string,
): AdventureSpecialBehavior | undefined {
  return (
    (specialKey ? registry.get(specialKey) : undefined) ?? registry.get(enemyId)
  );
}

export function listAdventureSpecialIds(): string[] {
  return [...registry.keys()];
}

registerAdventureSpecial({
  id: "front_shield",
  onBeforeHit(enemy, incomingDamage, ctx) {
    const shieldUp = enemy.phase === "idle" || enemy.phase === "chase";
    if (!shieldUp) return { damage: incomingDamage };
    const dot = enemy.dirX * ctx.attackDirX + enemy.dirY * ctx.attackDirY;
    if (dot < -0.5) {
      const msg =
        "Frost Shield blocked the frontal attack. Flank it or strike after it lunges!";
      ctx.events.push(
        makeEvent(EVT.blocked, enemy.x, enemy.y, {
          enemyId: enemy.enemyId,
          targetId: enemy.id,
          dx: enemy.dirX,
          dy: enemy.dirY,
          reason: "front_shield",
          message: msg,
        }),
      );
      return { blocked: true, damage: 0, blockReason: msg };
    }
    return { damage: incomingDamage };
  },
});

registerAdventureSpecial({
  id: "pack_howl",
  onUpdate(enemy, { state, sys, events }) {
    const flagKey = `howl:${enemy.id}`;
    const def = sys.data.enemies.get(enemy.enemyId);
    if (!def || state.changesByObjectId[flagKey]?.opened) return;
    if (enemy.hp / def.maxHp > 0.6) return;
    state.changesByObjectId[flagKey] = { opened: true };
    const ratDef = sys.data.enemies.get("frost_rat");
    if (!ratDef) return;
    for (const offset of [-18, 18]) {
      const id = `pack_rat_${state.idCounter++}`;
      state.enemiesById[id] = {
        id,
        enemyId: "frost_rat",
        spawnId: enemy.spawnId,
        homeX: enemy.x + offset,
        homeY: enemy.y,
        x: enemy.x + offset,
        y: enemy.y,
        hp: ratDef.maxHp,
        phase: "chase",
        phaseSec: 0,
        cooldownSec: 0,
        dirX: 1,
        dirY: 0,
        moveIndex: 0,
        hitDone: false,
        nightRound: 0,
      };
    }
    events.push(
      makeEvent(EVT.notice, enemy.x, enemy.y, {
        message:
          "The Scarred Alpha howled, and Frost Rats burst from the snow!",
      }),
    );
  },
});

registerAdventureSpecial({
  id: "immobile_turret",
  onUpdate(enemy) {
    enemy.knockbackTimer = 0;
    enemy.knockbackVx = 0;
    enemy.knockbackVy = 0;
    enemy.x = enemy.homeX;
    enemy.y = enemy.homeY;
  },
});

registerAdventureSpecial({
  id: "light_phase",
  onBeforeHit(enemy, incomingDamage, { state, sys, events }) {
    const lampRadius = 4.5 * sys.data.tileSize;
    const illuminated = sys.world.objectList.some(
      (o) =>
        o.kind === "mirror_lamp" &&
        state.changesByObjectId[o.id]?.lit &&
        Math.hypot(o.x - enemy.x, o.y - enemy.y) <= lampRadius,
    );
    if (!illuminated) {
      const msg =
        "The Mirror Wisp is immune in shadow. Light a brass mirror lamp and lure it into the light!";
      events.push(
        makeEvent(EVT.blocked, enemy.x, enemy.y, {
          enemyId: enemy.enemyId,
          targetId: enemy.id,
          dx: enemy.dirX,
          dy: enemy.dirY,
          reason: "light_phase",
          message: msg,
        }),
      );
      return { blocked: true, damage: 0, blockReason: msg };
    }
    return { damage: incomingDamage };
  },
});

const coalDrainBehavior: AdventureSpecialBehavior = {
  id: "coal_drain",
  onUpdate(_enemy, { state, dt, distance }) {
    if (distance <= 24 && !state.hero.inFire) {
      state.hero.light = Math.max(0, state.hero.light - 6 * dt);
    }
  },
};
registerAdventureSpecial(coalDrainBehavior);
registerAdventureSpecial({ ...coalDrainBehavior, id: "coal_shade" });
</file>

</files>
