import { cellIndex } from "../../shared/atlas";
import { type Atlas, LANDMARKS, type LandmarkId, REGION, SCALE, Surface } from "../../shared/contracts";
import { cellToPastTile } from "../../shared/coords";
import type { Point, World } from "./combat/types";

/** World pixels per Past tile; the combat sim measures in these. */
export const PAST_TILE_PX = 16;
export const PAST_SIZE_TILES = REGION.size * SCALE.pastTiles;

/** Centre of a landmark cell, in world pixels. */
export function landmarkPx(id: LandmarkId): Point {
  const tile = cellToPastTile(LANDMARKS[id]);
  return { x: tile.x * PAST_TILE_PX + PAST_TILE_PX / 2, y: tile.y * PAST_TILE_PX + PAST_TILE_PX / 2 };
}

/**
 * The real map (card 1.2). Movement tests the centre point.
 * Sea blocks; fresh water is frozen and can be walked on. A land cell
 * with atlas.tree > 170 (the Present threshold) has one trunk on its
 * north-west tile, which blocks. Checked against atlas 6047 on
 * 2026-12-31: all 32,233 open tiles are reachable from the camp and
 * the lighthouse is 132 tiles away; world.test.ts keeps that test.
 */
export function pastWorld(atlas: Atlas): World {
  const size = PAST_SIZE_TILES * PAST_TILE_PX;
  return {
    width: size,
    height: size,
    start: landmarkPx("camp"),
    fires: [
      { id: "camp", ...landmarkPx("camp") },
      { id: "relay_fire", ...landmarkPx("relay_fire") },
    ],
    blocked(x: number, y: number): boolean {
      if (x < 0 || y < 0 || x >= size || y >= size) return true;
      const tileX = Math.floor(x / PAST_TILE_PX);
      const tileY = Math.floor(y / PAST_TILE_PX);
      const cell = {
        x: REGION.x + Math.floor(tileX / SCALE.pastTiles),
        y: REGION.y + Math.floor(tileY / SCALE.pastTiles),
      };
      const index = cellIndex(cell);
      const surface = atlas.surface[index];
      if (surface === Surface.Sea) return true;
      if (surface !== Surface.Land) return false;
      const trunk =
        atlas.tree[index] > 170 &&
        tileX % SCALE.pastTiles === 0 &&
        tileY % SCALE.pastTiles === 0;
      return trunk;
    },
  };
}
