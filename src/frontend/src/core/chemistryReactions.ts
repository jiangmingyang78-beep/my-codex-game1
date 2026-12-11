import { type ChemistryCue, chemistryTileCue } from "./chemistryCue";
import {
  acceptsHeat,
  fireTemperature,
  chemistryRules as rules,
} from "./elementAttributes";
import type { ChemistryCell, ElementChemistry } from "./elementChemistry";
import type { ElementCell, ElementTerrain } from "./elementGridState";
import type { GameEvent } from "./types";

export interface ChemistryExposure {
  x: number;
  y: number;
  stage: number;
  mode: "adventure" | "survival";
  heat: readonly { x: number; y: number }[];
  terrain: ElementTerrain;
  wet(x: number, y: number): boolean;
  base(x: number, y: number): ElementCell | undefined;
  protected(x: number, y: number): boolean;
}

export const chemistryTimers = [
  "steam",
  "ice",
  "crystal",
  "water",
  "ember",
  "crystalRest",
] as const;
export function hasChemistryPhase(tile: ChemistryCell, time: number) {
  for (let i = 0; i < chemistryTimers.length; i++)
    if (tile[chemistryTimers[i]] > time) return true;
  return false;
}

type Cell = ChemistryCell & { x: number; y: number };
type ReactionOutput = {
  has(x: number, y: number, field: keyof ChemistryCell): boolean;
  tile(x: number, y: number): Cell;
  emit(kind: ChemistryCue, tile: Cell): void;
  crystal(tile: Cell): void;
  canForm: boolean;
  freezeUntil(time: number): void;
};

const sides = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
] as const;

export function reactToHeat(
  x: number,
  y: number,
  heat: boolean,
  input: ChemistryExposure,
  time: number,
  output: ReactionOutput,
) {
  const fire = input.base(x, y);
  const warm = heat || !!fire?.burning;
  const freeze = input.stage === rules.frostStage;
  const frost = output.has(x, y, "ice") || !!fire?.frostZone;
  const water = input.wet(x, y) || output.has(x, y, "water");
  if (freeze && water) {
    if (!output.has(x, y, "ice")) {
      const tile = output.tile(x, y);
      tile.ice = time + rules.frostSec;
      output.freezeUntil(tile.ice);
      tile.water = tile.steam = 0;
      output.emit("flash_freeze", tile);
    }
    return;
  }
  if (!warm) return;
  if (input.stage === rules.crystalStage) {
    const boundary =
      frost ||
      !!fire?.scorched ||
      sides.some(([dx, dy]) => {
        const adjacent = input.base(x + dx, y + dy);
        return (
          adjacent?.scorched ||
          adjacent?.frostZone ||
          output.has(x + dx, y + dy, "ice") ||
          ((input.terrain.attributes?.(x + dx, y + dy)?.temperature ?? 0) < 0 &&
            input.terrain.attributes?.(x + dx, y + dy)?.hardness === 1)
        );
      });
    if (
      boundary &&
      output.canForm &&
      !output.has(x, y, "crystal") &&
      !output.has(x, y, "crystalRest")
    ) {
      const tile = output.tile(x, y);
      tile.crystal = time + rules.crystalSec;
      output.crystal(tile);
      output.emit("crystal_form", tile);
    }
    return;
  }
  const attributes = input.terrain.attributes?.(x, y);
  const energy = heat ? rules.highHeat : fireTemperature(fire?.intensity ?? 0);
  const ice =
    frost || (attributes?.hardness === 1 && attributes.meltAt !== undefined);
  if (
    water ||
    ice ||
    (attributes ? acceptsHeat(attributes, energy) : input.terrain.snowy(x, y))
  ) {
    const tile = output.tile(x, y);
    tile.ice = 0;
    if (ice || !water || tile.water > time) tile.water = time + rules.waterSec;
    if ((water || ice) && energy >= rules.highHeat && tile.steam <= time) {
      tile.steam = time + rules.steamSec;
      output.emit("steam_burst", tile);
    }
  }
}

export function shatterChemistryIce(
  grid: ElementChemistry,
  x: number,
  y: number,
  size: number,
  stage: number,
  events: GameEvent[],
): void {
  const tile = grid.get(x, y);
  if (!tile || tile.ice <= grid.time) return;
  tile.ice = 0;
  chemistryTileCue(events, "shatter", { x, y }, size, stage);
}

export function chemistryWaterTerrain(
  terrain: ElementTerrain,
  phase: ElementChemistry,
): ElementTerrain {
  const height = terrain.flowHeight;
  if (!height || phase.iceUntil <= phase.time) return terrain;
  return {
    ...terrain,
    flowHeight: (x, y) =>
      (phase.get(x, y)?.ice ?? 0) > phase.time ? -1 : height(x, y),
  };
}
