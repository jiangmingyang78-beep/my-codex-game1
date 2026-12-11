import { EVT, makeEvent } from "@/core/events";
import type { GameEvent, RunState, Systems } from "@/core/types";
import { getAdventureSpecial } from "@/entities/adventureSpecialEnemies";
import { applyBurn, applyChill } from "../buffs";
import { igniteOilFromRiposte } from "../world/arenaBarrels";
import { type RiposteElement, tileNeighborhood } from "../world/elementGrid";
import { baseIceAt } from "../world/runTerrain";
import { interruptBossCombo } from "./bossFsm";
import { emberBoonModifiers } from "./emberBoons";
import { hitEnemy } from "./enemyDamage";

export const RIPOSTE_BURST = {
  radiusTiles: 2,
  ice: { damage: 2, chillSec: 2, slow: 0.5 },
  scorched: { burnSec: 3, knockbackSpeed: 285, knockbackSec: 0.24 },
  water: { blindSec: 0.9 },
  hitstopMs: 60,
  zoomAmount: 0.06,
} as const;

export function burstRiposteElements(
  state: RunState,
  sys: Systems,
  events: GameEvent[],
): RiposteElement[] {
  const { hero, elements, elapsedSec } = state;
  const size = sys.world.tileSize;
  const tx = Math.floor(hero.x / size);
  const ty = Math.floor(hero.y / size);
  const surfaces = new Set<RiposteElement>();
  for (const [dx, dy] of tileNeighborhood) {
    const x = tx + dx;
    const y = ty + dy;
    const surface = elements.surfaceAt(x, y, baseIceAt(sys, x, y));
    if (surface === "ice") elements.meltGround(x, y, events, false);
    if (surface && surface !== "burning") surfaces.add(surface);
  }
  const { ice, scorched, water, radiusTiles } = RIPOSTE_BURST;
  const mods = emberBoonModifiers(state, sys.data.emberBoons);
  const iceRadius = radiusTiles + mods.iceRiposteRadius;
  if (mods.iceRiposteRadius) {
    const { widthTiles, heightTiles } = sys.world;
    const shatterRadius = 1 + mods.iceRiposteRadius;
    for (
      let y = Math.max(0, ty - shatterRadius);
      y <= Math.min(heightTiles - 1, ty + shatterRadius);
      y++
    ) {
      for (
        let x = Math.max(0, tx - shatterRadius);
        x <= Math.min(widthTiles - 1, tx + shatterRadius);
        x++
      ) {
        if ((x - tx) ** 2 + (y - ty) ** 2 > shatterRadius ** 2) continue;
        if (elements.surfaceAt(x, y, baseIceAt(sys, x, y)) !== "ice") continue;
        elements.meltGround(x, y, events, false);
        surfaces.add("ice");
      }
    }
  }
  if (!surfaces.size) return [];
  const iceRadiusSq = (iceRadius * size) ** 2;
  const knockbackSpeed =
    scorched.knockbackSpeed * (1 + mods.scorchedRiposteForce);
  const radiusSq = (radiusTiles * size) ** 2;
  for (const enemy of Object.values(state.enemiesById)) {
    const dx = enemy.x - hero.x;
    const dy = enemy.y - hero.y;
    const distanceSq = dx * dx + dy * dy;
    if (
      enemy.hp <= 0 ||
      distanceSq > (surfaces.has("ice") ? iceRadiusSq : radiusSq)
    )
      continue;
    const def = sys.data.enemies.get(enemy.enemyId);
    if (!def) continue;
    const special = getAdventureSpecial(def.id, def.specialKey);
    if (special?.isUnlocked && !special.isUnlocked(enemy, state, sys)) continue;

    if (surfaces.has("ice")) {
      if (
        hitEnemy(
          state,
          sys,
          enemy,
          ice.damage,
          events,
          undefined,
          state.hero,
          true,
        )
      )
        events.push(makeEvent(EVT.iceImpact, enemy.x, enemy.y));
      if (!state.enemiesById[enemy.id]) continue;
      applyChill(
        enemy,
        elapsedSec,
        ice.chillSec,
        ice.slow,
        def.elementResistance,
      );
    }
    if (distanceSq <= radiusSq && surfaces.has("scorched")) {
      const distance = Math.sqrt(distanceSq);
      enemy.knockbackVx =
        (distance ? dx / distance : hero.facingX) * knockbackSpeed;
      enemy.knockbackVy =
        (distance ? dy / distance : hero.facingY) * knockbackSpeed;
      enemy.knockbackTimer = scorched.knockbackSec;
      if (
        applyBurn(
          enemy,
          elapsedSec,
          scorched.burnSec + mods.scorchedRiposteBurnSec,
          def.elementResistance,
        )
      )
        enemy.playerInteracted = true;
    }
    if (distanceSq <= radiusSq && surfaces.has("water")) {
      enemy.blindUntil =
        elapsedSec + water.blindSec + mods.waterRiposteBlindSec;
      if (enemy.bossFsm) interruptBossCombo(enemy.bossFsm);
      enemy.phase = "recovery";
      enemy.phaseSec = 0;
      enemy.aimX = undefined;
      enemy.aimY = undefined;
      enemy.hitDone = true;
      enemy.nextSense = 0;
    }
  }
  if (surfaces.has("scorched"))
    igniteOilFromRiposte(state, sys, radiusTiles * size, events);
  return [...surfaces];
}
