import { MILL_BUILDING, TILE, type World } from "@/systems";
import { ETERNAL_TEXTURE_KEY } from "@/systems/eternal/eternalWorld";
import { SNOW_VARIANT_COUNT, snowVariantAt } from "./snowVariants";
import {
  TERRAIN_TILE_PALETTE,
  TERRAIN_TILE_SIZE,
  isSnowBaseTile,
} from "./terrainTileArt";
import {
  NEIGHBOURS,
  createTrailTransitionArt,
  drawWinterTrail,
  tileHash,
} from "./winterTrailArt";
export { WINTER_TRAIL_PALETTE, tileHash } from "./winterTrailArt";

/** The subset of the vfx texture generator the world bake needs. */
export interface TileArt {
  ground(opts: {
    land: string;
    detail: string;
    floor?: number;
    variant?: number;
    seed?: number;
  }): { canvas: HTMLCanvasElement };
  tuft(opts: { color: string; lean?: number }): { canvas: HTMLCanvasElement };
  edge(opts: { color: string; side: number }): { canvas: HTMLCanvasElement };
}

const SNOW: { land: string; detail: string; floor: number } = {
  land: TERRAIN_TILE_PALETTE.snow.base,
  detail: TERRAIN_TILE_PALETTE.snow.detail,
  floor: 1,
};
const PATH = { land: "#8f8174", detail: "#6f6258", floor: 3 };
const PLANK = { land: "#6f5543", detail: "#4d392c", floor: 4 };
const ROCK = { land: "#262c40", detail: "#343c58", floor: 3 };
const MILL_WALL = { land: "#5a4a3e", detail: "#3d3129", floor: 3 };
const FIRE_BASE = { land: "#6b7180", detail: "#4a4f5e", floor: 3 };
const BOG = { land: "#3a4f46", detail: "#253630", floor: 2 };
const EDGE_COLOR = "#8497b2";
const WINTER_EDGE_COLOR = "#576b8c";
const TUFT_COLOR = "#7d98a4";
function inMill(tx: number, ty: number): boolean {
  const m = MILL_BUILDING;
  return tx >= m.x0 && tx <= m.x1 && ty >= m.y0 && ty <= m.y1;
}

function style(world: World, tx: number, ty: number): typeof SNOW {
  switch (world.tiles[ty * world.widthTiles + tx]) {
    case TILE.path:
    case TILE.door:
      return PATH;
    case TILE.floor:
      return PLANK;
    case TILE.wall:
      return inMill(tx, ty) ? MILL_WALL : ROCK;
    case TILE.fireBase:
      return FIRE_BASE;
    case TILE.bog:
      return BOG;
    default:
      return SNOW;
  }
}

function isWall(world: World, tx: number, ty: number): boolean {
  if (tx < 0 || ty < 0 || tx >= world.widthTiles || ty >= world.heightTiles)
    return true;
  return world.tiles[ty * world.widthTiles + tx] === TILE.wall;
}

/** Bakes the static terrain underneath the element tilemap. */
export function* bakeWorldCanvas(
  world: World,
  art: TileArt,
  snow: HTMLCanvasElement | null,
): Generator<void, HTMLCanvasElement> {
  const size = world.tileSize;
  const canvas = document.createElement("canvas");
  canvas.width = world.widthTiles * size;
  canvas.height = world.heightTiles * size;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("Canvas 2D is unavailable.");
  g.imageSmoothingEnabled = false;
  yield;
  const winter = world.textureKey !== ETERNAL_TEXTURE_KEY;
  const trim = winter ? createTrailTransitionArt() : null;
  yield;
  const edgeColor = winter ? WINTER_EDGE_COLOR : EDGE_COLOR;
  const tuftRate = winter ? 0.025 : 0.06;
  // Reuse bake-local canvases before the VFX API normalizes colors and builds cache keys.
  const ground = new Map<typeof SNOW, HTMLCanvasElement[]>();
  const edges: HTMLCanvasElement[] = [];
  const tufts: HTMLCanvasElement[] = [];
  let cell = 0;
  for (let ty = 0; ty < world.heightTiles; ty++) {
    for (let tx = 0; tx < world.widthTiles; tx++) {
      if ((cell++ & 15) === 15) yield;
      const tile = world.tiles[ty * world.widthTiles + tx];
      const variant = Math.floor(tileHash(tx, ty, 1) * 4);
      const px = tx * size;
      const py = ty * size;
      if (isSnowBaseTile(tile)) {
        if (snow) {
          const frame =
            snow.width >= TERRAIN_TILE_SIZE * SNOW_VARIANT_COUNT
              ? snowVariantAt(tx, ty, world.arena?.seed)
              : 0;
          g.drawImage(
            snow,
            frame * TERRAIN_TILE_SIZE,
            0,
            TERRAIN_TILE_SIZE,
            TERRAIN_TILE_SIZE,
            px,
            py,
            size,
            size,
          );
        }
      } else if (trim && tile === TILE.path) {
        drawWinterTrail(g, world, tx, ty, variant, trim);
      } else {
        const palette = style(world, tx, ty);
        let variants = ground.get(palette);
        if (!variants) {
          variants = [];
          ground.set(palette, variants);
        }
        variants[variant] ??= art.ground({
          ...palette,
          variant,
          seed: 3,
        }).canvas;
        g.drawImage(variants[variant], px, py);
      }
      if (tile !== TILE.snow && tile !== TILE.tree) continue;
      for (const [dx, dy, side] of NEIGHBOURS) {
        if (isWall(world, tx + dx, ty + dy)) {
          edges[side] ??= art.edge({ color: edgeColor, side }).canvas;
          g.drawImage(edges[side], px, py);
        }
      }
      if (tile === TILE.snow && tileHash(tx, ty, 7) < tuftRate) {
        const lean = Math.round(tileHash(tx, ty, 9) * 4) - 2;
        const index = lean + 2;
        tufts[index] ??= art.tuft({ color: TUFT_COLOR, lean }).canvas;
        g.drawImage(tufts[index], px + 1, py + 5);
      }
    }
  }
  return canvas;
}
