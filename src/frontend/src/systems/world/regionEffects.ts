import { EVT, makeEvent } from "@/core/events";
import type { GameEvent, RunState, Systems } from "@/core/types";
import { hitEnemy } from "../combat/enemyDamage";
import { type MoveOut, moveWithCollision } from "./collision";
import {
  type RegionModifiers,
  evaluateRegionModifiers,
} from "./regionModifiers";
import { igniteRunTile } from "./runElements";
import { ignite } from "./runLight";
import { appearanceChanged } from "./worldTypes";

const HERO_PUSH_RADIUS = 5;

const pushScratch: MoveOut = { x: 0, y: 0 };

export function tickRegionEffects(
  state: RunState,
  sys: Systems,
  sec: number,
  events: GameEvent[],
): RegionModifiers {
  const mods = evaluateRegionModifiers(state, sys);
  const rule = sys.data.regions.get(state.regionId)?.environmentRule;
  if (rule?.type === "periodic_gale" && mods.galeActive && !state.hero.inFire) {
    moveWithCollision(
      sys.world,
      state.changesByObjectId,
      state.hero.x,
      state.hero.y,
      rule.pushDirX * rule.pushSpeedPxPerSec * sec,
      rule.pushDirY * rule.pushSpeedPxPerSec * sec,
      HERO_PUSH_RADIUS,
      pushScratch,
    );
    state.hero.x = pushScratch.x;
    state.hero.y = pushScratch.y;
    events.push(
      makeEvent("env.gale_tick", state.hero.x, state.hero.y, {
        dirX: rule.pushDirX,
        dirY: rule.pushDirY,
      }),
    );
  }
  return mods;
}

export function detonateResinBarrel(
  state: RunState,
  sys: Systems,
  barrelId: string,
  events: GameEvent[],
): boolean {
  const barrel = sys.world.objects.get(barrelId);
  if (
    !barrel ||
    barrel.kind !== "explosive_barrel" ||
    state.changesByObjectId[barrelId]?.opened
  )
    return false;
  const rule = sys.data.regions.get(barrel.regionId)?.environmentRule;
  const radiusPx =
    (rule?.type === "explosive_barrels" ? rule.blastRadiusTiles : 2.5) *
    sys.data.tileSize;
  const damage = rule?.type === "explosive_barrels" ? rule.blastDamage : 4;
  appearanceChanged(state);
  state.changesByObjectId[barrelId] = { opened: true };
  igniteRunTile(state, sys, barrel.x, barrel.y, events);
  ignite(
    state,
    { id: barrelId, x: barrel.x, y: barrel.y, radius: radiusPx },
    3,
  );
  events.push(
    makeEvent(EVT.campLit, barrel.x, barrel.y, {
      objectId: barrelId,
      count: 10,
      kind: "barrel_blast",
    }),
  );
  events.push(
    makeEvent(EVT.notice, barrel.x, barrel.y, {
      message: "The pine buckets burst and the flames sprung around!",
    }),
  );
  for (const enemy of Object.values(state.enemiesById)) {
    if (Math.hypot(enemy.x - barrel.x, enemy.y - barrel.y) <= radiusPx) {
      hitEnemy(state, sys, enemy, damage, events);
    }
  }
  return true;
}
