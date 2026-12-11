import { exposeChemistry } from "@/core/chemistryStatus";
import { chemistryRules } from "@/core/elementAttributes";
import { enemyIds } from "@/core/enemyRoster";
import type { GameEvent, RunState, Systems } from "@/core/types";
import { getInkState, isInsideInkSeal } from "@/features/ink/sim/inkPolarity";
import { forEachFireSource } from "../campCircle";
import { runTerrain } from "./runTerrain";
import { torchStance } from "./torchStance";

export function stepRunChemistry(
  state: RunState,
  sys: Systems,
  dt: number,
  events: GameEvent[],
) {
  const grid = state.elements;
  if (!grid.chemistry.ready(dt)) return;
  const { stage, seal, spellSeal } = getInkState(state);
  const size = sys.world.tileSize;
  const x = Math.floor(state.hero.x / size);
  const y = Math.floor(state.hero.y / size);
  const terrain = runTerrain(state, sys);
  const radius =
    chemistryRules.adventure.activityRadiusTiles +
    chemistryRules.adventure.heatRadiusTiles;
  const heat: { x: number; y: number }[] = [];
  forEachFireSource(state, sys, (px, py) => {
    const tx = Math.floor(px / size);
    const ty = Math.floor(py / size);
    if (Math.max(Math.abs(tx - x), Math.abs(ty - y)) <= radius)
      heat.push({ x: tx, y: ty });
  });
  if (state.hero.light > 0 && torchStance(state).stance === "flare")
    heat.push({ x, y });
  const inside = (tx: number, ty: number) =>
    !!(seal || spellSeal) && isInsideInkSeal(state, tx, ty);
  const baseWater = (tx: number, ty: number) =>
    terrain.waterSource?.(tx, ty) === true;
  grid.chemistry.advance(
    {
      x,
      y,
      stage,
      mode: "adventure",
      heat,
      terrain,
      wet: (tx, ty) =>
        baseWater(tx, ty) ||
        grid.water.isWading(tx, ty) ||
        !!grid.at(tx, ty)?.meltedSnow,
      base: (tx, ty) => grid.at(tx, ty),
      protected: inside,
    },
    events,
  );
  const sec = chemistryRules.stepSec;
  exposeChemistry(
    state.hero,
    grid,
    x,
    y,
    sec,
    stage,
    inside(x, y),
    baseWater(x, y),
  );
  const ids = enemyIds(state);
  for (let at = 0; at < ids.length; at++) {
    const id = ids[at];
    const enemy = state.enemiesById[id];
    const tx = Math.floor(enemy.x / size);
    const ty = Math.floor(enemy.y / size);
    if (
      enemy.hp <= 0 ||
      (!enemy.chemistryStatus &&
        Math.max(Math.abs(tx - x), Math.abs(ty - y)) > radius)
    )
      continue;
    exposeChemistry(
      enemy,
      grid,
      tx,
      ty,
      sec,
      stage,
      inside(tx, ty),
      baseWater(tx, ty),
      enemy.boss || enemy.category === "elite",
    );
  }
}
