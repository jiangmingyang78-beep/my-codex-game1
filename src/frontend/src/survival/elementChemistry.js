import { exposeChemistry } from "../core/chemistryStatus";
import { chemistryRules } from "../core/elementAttributes";
import { SIZE } from "./config.js";
import { survivalInkField } from "./inkCombat.js";

export function stepSurvivalChemistry(run, dt, events, sleeping) {
  const grid = run.elementGrid;
  if (!grid.chemistry.ready(dt)) return;
  const { x, y } = run.worldCell(run.player);
  const terrain = run.elementTerrain;
  const { stage, protectedCell } = survivalInkField(run);
  const heat = run.survivalHeatSources().map((source) => run.worldCell(source));
  const baseWater = (tx, ty) => terrain.waterSource?.(tx, ty) === true;
  grid.chemistry.advance(
    {
      x,
      y,
      stage,
      mode: "survival",
      heat,
      terrain,
      wet: (tx, ty) =>
        baseWater(tx, ty) ||
        grid.water.isWading(tx, ty) ||
        !!grid.at(tx, ty)?.meltedSnow,
      base: (tx, ty) => grid.at(tx, ty),
      protected: protectedCell,
    },
    events,
  );
  if (sleeping) return;
  for (const actor of [run.player, ...run.enemies]) {
    if (actor.hp <= 0) continue;
    const cell = run.worldCell(actor);
    exposeChemistry(
      actor,
      grid,
      cell.x,
      cell.y,
      chemistryRules.stepSec,
      stage,
      protectedCell(cell.x, cell.y),
      baseWater(cell.x, cell.y),
      actor.boss || actor.max > 2,
    );
  }
}

export function collectSurvivalCrystal(run, deps, dx, dy) {
  if (run.mode !== "survival" || !run.elementGrid) return false;
  const { stage, protectedCell } = survivalInkField(run);
  const grid = run.elementGrid;
  const { x, y } = deps.worldCell(run.player);
  if (protectedCell(x, y)) return false;
  let nearest;
  let closest = dx === undefined ? 2 * SIZE : deps.combatWeapon().range;
  grid.chemistry.visitCrystals(x, y, closest / SIZE + 1, (tile) => {
    if (protectedCell(tile.x, tile.y)) return;
    const target = { x: (tile.x + 0.5) * SIZE, y: (tile.y + 0.5) * SIZE };
    const sx = target.x - run.player.x;
    const sy = target.y - run.player.y;
    const d = Math.hypot(sx, sy);
    if (
      d > closest ||
      (dx !== undefined &&
        d > 10 &&
        (sx * dx + sy * dy) / d < deps.combatWeapon().arc) ||
      (deps.clearCombatPath && !deps.clearCombatPath(run.player, target, d))
    )
      return;
    nearest = { tile, target };
    closest = d;
  });
  if (!nearest) return false;
  const events = [];
  if (
    !grid.chemistry.breakCrystal(
      nearest.tile.x,
      nearest.tile.y,
      events,
      stage,
      run.player,
    )
  )
    return false;
  const { emberReward, quartzReward } = chemistryRules.survival;
  deps.dropGroundItems(nearest.target, {
    ember_dust: emberReward,
    quartz: quartzReward,
  });
  deps.presentElements(events);
  deps.writeSave();
  return true;
}
