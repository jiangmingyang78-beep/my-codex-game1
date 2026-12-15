import type { GameData } from "@/core/dataTypes";
import diskOverrides from "@/data/worldOverrides.json";
import { stampAdventureArenas } from "./adventureArena";
import { type LdtkProjectJson, buildWorldFromLdtk } from "./ldtkAdapter";
import { WORLD_LAYOUT } from "./worldLayout";
import { type Grid, at, carveTerrain, tileIndex } from "./worldOverrides";
import * as edits from "./worldOverrides";
import { placeWorldResources, tileCenter } from "./worldPlacement";
import {
  type SpawnPoint,
  type World,
  type WorldObject,
  sortedWorldObjects,
} from "./worldTypes";

/** Builds the deterministic tile grid, collision data and object table. */
export function generateWorld(
  data: GameData,
  layout = WORLD_LAYOUT,
  overrides: edits.WorldOverrides = diskOverrides,
  arenaSeed?: number,
): World {
  const { widthTiles: w, heightTiles: h } = data.balance.world;
  const size = data.tileSize;
  if (!Number.isInteger(w) || !Number.isInteger(h) || w < 1 || h < 1)
    throw new Error("Invalid world dimensions");
  const g: Grid = { w, h, tiles: new Uint8Array(w * h) };
  carveTerrain(g, layout);
  const { campfire, heroStart } = layout;
  tileIndex(g, heroStart.x, heroStart.y);
  const nodes = placeWorldResources(data, g, layout);

  const objects = new Map<string, WorldObject>();
  const add = (o: WorldObject) => {
    if (objects.has(o.id)) throw new Error(`Duplicate map object ${o.id}`);
    objects.set(o.id, o);
  };
  const pos = (p: { x: number; y: number }) => ({
    x: tileCenter(p.x, size),
    y: tileCenter(p.y, size),
  });
  add({
    id: data.worldObjects.mainCampfireId,
    kind: "campfire",
    fireproof: true,
    regionId: data.balance.starting.regionId,
    ...pos(campfire),
  });
  const gateTiles = new Map<number, string>();
  const spawns = new Map<string, SpawnPoint>();
  for (const {
    bounds,
    gate,
    relay,
    beacon,
    barrels,
    mirrorLamps,
  } of layout.regions) {
    const region = data.regions.get(bounds.id);
    if (!region) throw new Error(`Unknown map region ${bounds.id}`);
    const gateId = region.entry.gateId;
    if (Boolean(gateId) !== Boolean(gate?.tiles.length))
      throw new Error(`Missing gate id or tiles for ${region.id}`);
    if (gateId && gate) {
      add({
        id: gateId,
        kind: "gate",
        regionId: region.id,
        ...pos(gate.interactAt),
      });
      for (const t of gate.tiles) {
        const index = at(g, t.x, t.y);
        if (gateTiles.has(index))
          throw new Error(`Overlapping gate tile (${t.x}, ${t.y})`);
        gateTiles.set(index, gateId);
      }
    }
    if (Boolean(region.relaySocketId) !== Boolean(relay))
      throw new Error(`Missing relay id or tile for ${region.id}`);
    if (region.relaySocketId && relay)
      add({
        id: region.relaySocketId,
        kind: "relay_socket",
        regionId: region.id,
        ...pos(relay),
      });
    if (beacon)
      add({
        id: data.worldObjects.finalBeaconId,
        kind: "beacon",
        regionId: region.id,
        ...pos(beacon),
      });
    for (const p of region.storyProps ?? []) {
      add({
        id: p.id,
        kind: "story_prop",
        regionId: region.id,
        ...pos({ x: p.tileX, y: p.tileY }),
        spriteKey: p.spriteKey,
        storyToast: p.toast,
        unlockNoteId: p.unlockNoteId,
        itemId: p.rewardItem?.itemId,
        yield: p.rewardItem?.count,
        pickupId: p.rewardItem?.pickupId,
      });
    }
    (barrels ?? []).forEach((b, idx) =>
      add({
        id: `${region.id}_barrel_${idx + 1}`,
        kind: "explosive_barrel",
        regionId: region.id,
        ...pos(b),
      }),
    );
    (mirrorLamps ?? []).forEach((m, idx) =>
      add({
        id: `${region.id}_lamp_${idx + 1}`,
        kind: "mirror_lamp",
        regionId: region.id,
        ...pos(m),
      }),
    );
    for (const s of [...edits.residents(region), ...region.nightSpawns]) {
      const t = layout.spawns[s.spawnId];
      if (!t) throw new Error(`Missing spawn tile for ${s.spawnId}`);
      if (spawns.has(s.spawnId))
        throw new Error(`Duplicate spawn id ${s.spawnId}`);
      spawns.set(s.spawnId, {
        spawnId: s.spawnId,
        regionId: region.id,
        ...pos(t),
      });
    }
  }
  for (const n of nodes) add(n);

  const world = {
    widthTiles: w,
    heightTiles: h,
    tileSize: size,
    tiles: g.tiles,
    regions: layout.regions.map(({ bounds }) => bounds),
    objects,
    objectList: sortedWorldObjects(objects),
    spawns,
    gateTiles,
    heroStart: pos(heroStart),
    campfire: pos(campfire),
  };
  const edited = edits.applyWorldOverrides(world, overrides);
  return adventureWorldForSeed(edited, data, arenaSeed);
}

const arenaBases = new WeakMap<World, World>();
const lastArena = new WeakMap<World, World>();

export function adventureWorldForSeed(
  world: World,
  data: GameData,
  seed: number | undefined,
): World {
  if (world.arena?.seed === seed) return world;
  const base = arenaBases.get(world) ?? world;
  if (seed === undefined) return base;
  const previous = lastArena.get(base);
  if (previous?.arena?.seed === seed) return previous;
  const draft = stampAdventureArenas(base, data, seed);
  arenaBases.set(draft, base);
  lastArena.set(base, draft);
  return draft;
}

const worldsByData = new WeakMap<GameData, World>();
export function getWorld(data: GameData, ldtkMap?: LdtkProjectJson): World {
  if (ldtkMap) return buildWorldFromLdtk(ldtkMap, data);
  const cached = worldsByData.get(data);
  if (cached) return cached;
  const world = generateWorld(data);
  edits.syncResidentSpawns(data, world, diskOverrides);
  worldsByData.set(data, world);
  return world;
}
