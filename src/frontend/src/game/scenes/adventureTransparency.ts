import { itemName } from "@/core/gameData";
import { LookupIndex } from "@/core/lookupIndex";
import {
  adventureEnemyDefinition,
  adventureTier,
} from "@/core/spatialEncounters";
import { lootProbability } from "@/core/spatialGradient";
import type { EnemyState } from "@/core/types";
import { createWorldLookupOverlay } from "@/shared/WorldLookupOverlay.js";
import { bindItemLookup } from "@/shared/lookupDialog.js";
import "@/shared/transparency.css";
import { campRadiusPx, fixtureRadius } from "@/systems/campCircle";
import { eternalEnemyMaxHp } from "@/systems/eternal/eternalSpawn";
import { countOf } from "@/systems/inventory";
import type { WorldObject } from "@/systems/world/worldTypes";
import Phaser from "phaser";
import type { RunSession } from "../session/RunSession";
import { AdventureCoverage } from "./adventureCoverage";
import { enemyHealthRow } from "./adventureEnemyHealthRow";
import { groundLootDetails, pickGroundLoot } from "./adventureGroundLookup";
import { resourceDetails } from "./adventureResourceDetails";
import type { PlayScreen } from "./bindSceneCommands";
import { terrainResistanceRows } from "./enemyTerrainResistance";

const lookupByData = new WeakMap<RunSession["sys"]["data"], LookupIndex>();

function lookupIndex({ sys }: RunSession): LookupIndex {
  const { data, world } = sys;
  const cached = lookupByData.get(data);
  if (cached) return cached;
  const index = new LookupIndex();
  for (const recipe of data.recipeList) {
    const output =
      recipe.output.type === "item"
        ? { [recipe.output.id]: recipe.output.count }
        : {};
    index.recipe(
      recipe.name,
      recipe.inputs,
      output,
      recipe.output.type === "item" ? "Crafting" : "Camp project",
    );
  }
  for (const enemy of data.enemies.values()) {
    index.enemy(
      enemy.id,
      enemy.name,
      enemy.drops.map((drop) => ({
        id: drop.itemId,
        count: drop.count,
        chance: drop.probability,
        pickupId: drop.pickupId,
      })),
    );
  }
  for (const region of data.regionList) {
    for (const prop of region.storyProps ?? []) {
      const reward = prop.rewardItem;
      if (reward)
        index.source(reward.itemId, {
          kind: "Discovery",
          label: region.name,
          amount: reward.count,
        });
    }
  }
  const gathering = new Set<string>();
  for (const object of world.objectList) {
    if (object.kind !== "node" || !object.itemId) continue;
    const key = `${object.regionId}:${object.itemId}:${object.yield}`;
    if (gathering.has(key)) continue;
    gathering.add(key);
    index.source(object.itemId, {
      kind: "Gathering",
      label: data.regions.get(object.regionId)?.name ?? object.regionId,
      amount: object.yield,
    });
  }
  for (const item of data.itemList) {
    for (const effect of item.effects ?? []) {
      if (effect.type === "restore_stat" && effect.stat === "light")
        index.fuel(item.id, "Field torch", effect.amount);
    }
  }
  lookupByData.set(data, index);
  return index;
}

type Target = {
  key: string;
  enemy?: EnemyState;
  object?: WorldObject;
  lootId?: string;
};
type Details = { title: string; rows: string[][] };

export function createAdventureTransparency(
  scene: Phaser.Scene,
  session: RunSession,
) {
  const { state, sys } = session;
  const { data, world } = sys;
  const parent = scene.game.canvas.parentElement ?? document.body;
  let screen: PlayScreen = "playing";
  const index = lookupIndex(session);
  const name = (id: string) => itemName(data, id);
  const unbind = bindItemLookup({
    index,
    name,
    allowed: () => screen === "playing" || screen === "craft",
  });
  const coverage = new AdventureCoverage(scene, session, parent);
  const aim = new Phaser.Math.Vector2();

  function pick(): Target | null {
    const pointer = scene.input.activePointer;
    if (
      !pointer.event ||
      pointer.wasTouch ||
      !scene.game.canvas.matches(":hover")
    )
      return null;
    scene.cameras.main.getWorldPoint(pointer.x, pointer.y, aim);
    let target: Target | null = null;
    let best = data.tileSize ** 2 * 0.65;
    for (const id in state.enemiesById) {
      const enemy = state.enemiesById[id];
      const sq = (enemy.x - aim.x) ** 2 + (enemy.y - 5 - aim.y) ** 2;
      if (enemy.hp <= 0 || sq >= best) continue;
      target = { key: `enemy:${id}`, enemy };
      best = sq;
    }
    for (const object of world.objectList) {
      if (
        !["campfire", "node", "relay_socket", "mirror_lamp", "beacon"].includes(
          object.kind,
        )
      )
        continue;
      const sq = (object.x - aim.x) ** 2 + (object.y - aim.y) ** 2;
      if (sq >= best) continue;
      target = { key: object.id, object };
      best = sq;
    }
    return pickGroundLoot(state.groundLoot, aim, best) ?? target;
  }

  function read(target: Target): Details | null {
    if (target.lootId !== undefined)
      return groundLootDetails(state.groundLoot[target.lootId], name);
    if (target.enemy) {
      const enemy = target.enemy;
      if (enemy.hp <= 0 || state.enemiesById[enemy.id] !== enemy) return null;
      const def = data.enemies.get(enemy.enemyId);
      if (!def) return null;
      const drops = index.enemyDrops(def.id);
      const tier = adventureTier(sys, enemy.x, enemy.y);
      const maxHp =
        eternalEnemyMaxHp(enemy) ??
        adventureEnemyDefinition(sys, enemy, def).maxHp;
      return {
        title: def.name,
        rows: [
          enemyHealthRow(enemy.hp, maxHp),
          ...terrainResistanceRows(state, def.elementResistance),
          ...drops.map((drop) => {
            const issued =
              drop.pickupId &&
              (Object.hasOwn(state.groundLoot, drop.pickupId) ||
                state.collectedPickups.includes(drop.pickupId));
            const chance = drop.pickupId
              ? drop.chance
              : lootProbability(drop.chance, drop.id, tier);
            return [
              name(drop.id),
              `×${drop.count} · ${issued ? "Already issued" : `${Number((100 * chance).toFixed(2))}%`}`,
            ];
          }),
          ...(!drops.length ? [["Drops", "None"]] : []),
        ],
      };
    }
    const object = target.object;
    if (!object) return null;
    const change = state.changesByObjectId[object.id];
    if (object.itemId) return resourceDetails(sys, object, change, name);
    if (object.kind === "campfire")
      return {
        title: "Campfire",
        rows: [
          ["Level", String(state.campLevel)],
          ["Light radius", `${campRadiusPx(state, sys) / data.tileSize} tiles`],
        ],
      };
    const title =
      object.kind === "relay_socket"
        ? "Fire station"
        : object.kind === "mirror_lamp"
          ? "Mirror lamp"
          : "Beacon";
    return {
      title,
      rows: [
        ["State", change?.lit ? "Lit" : "Unlit"],
        [
          change?.lit ? "Light radius" : "Light radius when lit",
          `${fixtureRadius(object.kind, sys) / data.tileSize} tiles`,
        ],
        ...(object.kind === "relay_socket" && !change?.lit
          ? [
              ["To light", `Place 1 ${name("relay_kit")}`],
              [
                "In pack",
                `${name("relay_kit")} ×${countOf(state.inventory, "relay_kit")}`,
              ],
            ]
          : []),
      ],
    };
  }

  const details = createWorldLookupOverlay(parent, {
    pick,
    read,
    enabled: () => screen === "playing",
  });
  return {
    update(next: PlayScreen, now: number) {
      screen = next;
      details.update(now);
      coverage.update(next === "playing");
    },
    destroy() {
      unbind();
      details.destroy();
      coverage.destroy();
    },
  };
}
