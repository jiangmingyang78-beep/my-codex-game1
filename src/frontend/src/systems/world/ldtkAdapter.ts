import type { GameData } from "@/core/dataTypes";
import { type LdtkProjectJson, ldtkField as field } from "@/core/ldtkSetPiece";
import {
  type ObjectKind,
  type RegionBounds,
  type SpawnPoint,
  TILE,
  type World,
  type WorldObject,
} from "./worldTypes";

export function buildWorldFromLdtk(
  ldtk: LdtkProjectJson,
  data: GameData,
  levelIndex = 0,
): World {
  const level = ldtk.levels[levelIndex];
  if (!level?.layerInstances) {
    throw new Error(
      "The LDtk level is missing valid dimensions or layerInstances",
    );
  }

  const terrainLayer = level.layerInstances.find(
    (l) => l.__identifier === "Terrain" && l.__type === "IntGrid",
  );
  const entityLayer = level.layerInstances.find(
    (l) => l.__identifier === "Entities" && l.__type === "Entities",
  );
  if (!terrainLayer?.intGridCsv || !entityLayer?.entityInstances) {
    throw new Error(
      "The LDtk level requires a Terrain IntGrid layer and an Entities layer",
    );
  }

  const widthTiles = terrainLayer.__cWid;
  const heightTiles = terrainLayer.__cHei;
  const tileSize = terrainLayer.__gridSize || data.tileSize;
  const tiles = new Uint8Array(widthTiles * heightTiles);

  for (let i = 0; i < tiles.length; i++) {
    const raw = terrainLayer.intGridCsv[i] ?? 4;
    tiles[i] = raw > 0 ? raw - 1 : TILE.wall;
  }

  const regions: RegionBounds[] = [];
  const objects = new Map<string, WorldObject>();
  const spawns = new Map<string, SpawnPoint>();
  const gateTiles = new Map<number, string>();
  let heroStart = { x: tileSize * 2, y: tileSize * 2 };
  let campfire = { x: tileSize * 2, y: tileSize * 2 };

  const addObj = (o: WorldObject) => {
    if (objects.has(o.id)) throw new Error(`LDtk repeats object :: ${o.id}`);
    objects.set(o.id, o);
  };

  for (const e of entityLayer.entityInstances) {
    const cx = e.px[0] + e.width * 0.5;
    const cy = e.px[1] + e.height * 0.5;
    const regionId = field<string>(
      e,
      "regionId",
      data.balance.starting.regionId,
    );

    switch (e.__identifier) {
      case "HeroStart":
        heroStart = { x: cx, y: cy };
        break;
      case "Campfire":
        campfire = { x: cx, y: cy };
        tiles[e.__grid[1] * widthTiles + e.__grid[0]] = TILE.fireBase;
        addObj({
          id: data.worldObjects.mainCampfireId,
          kind: "campfire",
          regionId,
          x: cx,
          y: cy,
        });
        break;
      case "Region": {
        const w = Math.max(1, Math.round(e.width / tileSize));
        const h = Math.max(1, Math.round(e.height / tileSize));
        regions.push({
          id: regionId,
          x0: e.__grid[0],
          y0: e.__grid[1],
          x1: e.__grid[0] + w - 1,
          y1: e.__grid[1] + h - 1,
        });
        break;
      }
      case "Spawn": {
        const spawnId = field<string>(e, "spawnId", "");
        if (!spawnId)
          throw new Error("The zzyId is missing from the LTtk PBOM entity");
        spawns.set(spawnId, { spawnId, regionId, x: cx, y: cy });
        break;
      }
      case "Gate": {
        const gateId = field<string>(e, "gateId", "");
        if (!gateId) throw new Error("The LDkkuka entity lacks a Id");
        addObj({ id: gateId, kind: "gate", regionId, x: cx, y: cy });
        const tw = Math.max(1, Math.round(e.width / tileSize));
        const th = Math.max(1, Math.round(e.height / tileSize));
        for (let dy = 0; dy < th; dy++) {
          for (let dx = 0; dx < tw; dx++) {
            const idx = (e.__grid[1] + dy) * widthTiles + (e.__grid[0] + dx);
            tiles[idx] = TILE.door;
            gateTiles.set(idx, gateId);
          }
        }
        break;
      }
      case "RelaySocket": {
        const relayId = field<string>(e, "relayId", "");
        tiles[e.__grid[1] * widthTiles + e.__grid[0]] = TILE.fireBase;
        addObj({ id: relayId, kind: "relay_socket", regionId, x: cx, y: cy });
        break;
      }
      case "ResourceNode": {
        const objectId = field<string>(
          e,
          "objectId",
          `node_${e.__grid[0]}_${e.__grid[1]}`,
        );
        const itemId = field<string>(e, "itemId", "wood");
        addObj({
          id: objectId,
          kind: "node",
          regionId,
          x: cx,
          y: cy,
          itemId,
          yield: field<number>(e, "yield", 1),
          renewable: data.dawnRenewal.renewableItemIds.includes(itemId),
        });
        break;
      }
      case "StoryProp":
      case "OilBarrel":
      case "ExplosiveBarrel":
      case "MirrorLamp": {
        const kindMap: Record<string, ObjectKind> = {
          StoryProp: "story_prop",
          ExplosiveBarrel: "explosive_barrel",
          OilBarrel: "oil_barrel",
          MirrorLamp: "mirror_lamp",
        };
        addObj({
          id: field<string>(
            e,
            "objectId",
            `${e.__identifier}_${e.__grid[0]}_${e.__grid[1]}`,
          ),
          kind: kindMap[e.__identifier],
          regionId,
          x: cx,
          y: cy,
          storyToast: field<string | undefined>(e, "toast", undefined),
          unlockNoteId: field<string | undefined>(e, "unlockNoteId", undefined),
        });
        break;
      }
      default:
        break;
    }
  }

  return {
    widthTiles,
    heightTiles,
    tileSize,
    tiles,
    regions,
    objects,
    objectList: [...objects.values()].sort((a, b) => (a.id < b.id ? -1 : 1)),
    spawns,
    gateTiles,
    heroStart,
    campfire,
  };
}

export type { LdtkProjectJson } from "@/core/ldtkSetPiece";
/** @public LDtk set-piece conversion retained at the original adapter path. */
export { setPieceFromLdtk } from "@/core/ldtkSetPiece";
export { stampSetPieceIntoWorld } from "./setPieceStamp";
/** @public Stamp type retained for existing LDtk adapter consumers. */
export type { StampableSetPiece } from "./setPieceStamp";
