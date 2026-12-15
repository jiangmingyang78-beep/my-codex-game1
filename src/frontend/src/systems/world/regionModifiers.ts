import type { RunState, Systems } from "@/core/types";
import { ownedStatBonus } from "../itemEffects";
import { TILE } from "./worldTypes";

export interface RegionModifiers {
  speedMult: number;
  lightDrainMult: number;
  lightRadiusMult: number;
  slipperyDrag: number | null;
  galeActive: boolean;
}

function tileAt(sys: Systems, tx: number, ty: number): number {
  const { widthTiles, heightTiles, tiles } = sys.world;
  if (tx < 0 || ty < 0 || tx >= widthTiles || ty >= heightTiles)
    return TILE.wall;
  return tiles[ty * widthTiles + tx];
}

const lampsByObjects = new WeakMap<
  Systems["world"]["objectList"],
  Map<string, string[]>
>();

export function litMirrorLamps(state: RunState, sys: Systems): number {
  const { objectList } = sys.world;
  let index = lampsByObjects.get(objectList);
  if (!index) {
    index = new Map();
    for (const object of objectList) {
      if (object.kind !== "mirror_lamp") continue;
      const ids = index.get(object.regionId);
      if (ids) ids.push(object.id);
      else index.set(object.regionId, [object.id]);
    }
    lampsByObjects.set(objectList, index);
  }
  const ids = index.get(state.regionId);
  if (!ids) return 0;
  let lit = 0;
  for (const id of ids) if (state.changesByObjectId[id]?.lit) lit++;
  return lit;
}
export function evaluateRegionModifiers(
  state: RunState,
  sys: Systems,
): RegionModifiers {
  const out: RegionModifiers = {
    speedMult: 1,
    lightDrainMult: 1,
    lightRadiusMult: 1,
    slipperyDrag: null,
    galeActive: false,
  };
  const rule = sys.data.regions.get(state.regionId)?.environmentRule;
  const tx = Math.floor(state.hero.x / sys.data.tileSize);
  const ty = Math.floor(state.hero.y / sys.data.tileSize);
  const tile = tileAt(sys, tx, ty);

  const onArenaIce = sys.world.arena?.ice.has(ty * sys.world.widthTiles + tx);
  if (tile === TILE.ice && state.elements.surfaceAt(tx, ty, true) === "ice") {
    if (rule?.type === "slippery_ice") out.slipperyDrag = rule.drag;
    else if (onArenaIce) out.slipperyDrag = 4.2;
  }
  if (rule?.type === "dense_fog_bog") {
    const onSafe = tile === TILE[rule.safeTile];
    if (!onSafe && tile === TILE.bog) out.speedMult = rule.bogSpeedMult;
    const hasLantern =
      (state.inventory.ember_lantern ?? 0) > 0 ||
      (state.inventory.lantern ?? 0) > 0;
    if (!hasLantern) out.lightDrainMult = rule.fogLightDrainMult;
  } else if (rule?.type === "periodic_gale") {
    const phaseSec = state.elapsedSec % rule.intervalSec;
    if (phaseSec >= rule.intervalSec - rule.durationSec) {
      out.galeActive = true;
      out.lightRadiusMult = rule.lightRadiusMult;
    }
  } else if (rule?.type === "low_pressure_storm") {
    const resist = ownedStatBonus(sys.data, state.inventory, "coldResist");
    out.lightDrainMult = Math.max(
      0.4,
      rule.lightDrainMult * (1 - resist * rule.coldScale),
    );
  } else if (rule?.type === "mirror_darkroom") {
    out.lightRadiusMult =
      litMirrorLamps(state, sys) >= rule.requiredLamps ? 1.15 : 0.7;
  }
  return out;
}
