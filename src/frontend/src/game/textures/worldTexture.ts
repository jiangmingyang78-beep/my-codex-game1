import trailArt from "@/data/trailTransitionArt.json";
import { MILL_BUILDING, TILE, type World } from "@/systems";
import { ETERNAL_TEXTURE_KEY } from "@/systems/eternal/eternalWorld";
import { SNOW_VARIANT_COUNT, snowVariantAt } from "./snowVariants";
import {
  TERRAIN_TILE_PALETTE,
  TERRAIN_TILE_SIZE,
  isSnowBaseTile,
} from "./terrainTileArt";

function trailRotations(rows: string[]): HTMLCanvasElement[] {
  const palette: Record<string, string> = trailArt.ink;
  return Array.from({ length: 4 }, (_, rotation) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = TERRAIN_TILE_SIZE;
    const g = canvas.getContext("2d");
    if (!g) throw new Error("Canvas 2D is unavailable.");
    for (let y = 0; y < rows.length; y++)
      for (let x = 0; x < rows[y].length; x++) {
        const color = palette[rows[y][x]];
        if (!color) continue;
        let u = x;
        let v = y;
        for (let turn = 0; turn < rotation; turn++)
          [u, v] = [TERRAIN_TILE_SIZE - 1 - v, u];
        g.fillStyle = color;
        g.fillRect(u, v, 1, 1);
      }
    return canvas;
  });
}

const createTrailTransitionArt = () => ({
  edges: trailArt.edges.map(trailRotations),
  corners: trailRotations(trailArt.inner),
});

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

export function tileHash(x: number, y: number, salt = 0): number {
  let v =
    Math.imul(x + 101, 374761393) ^
    Math.imul(y + 57, 668265263) ^
    Math.imul(salt + 13, 1274126177);
  v = (v ^ (v >>> 13)) >>> 0;
  return (v % 1009) / 1009;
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
export const WINTER_TRAIL_PALETTE = {
  base: "#b7a8a4",
  rim: "#b1bdcb",
  shoulder: "#9894a1",
  detail: "#a1999a",
};
/** Edge dither sides: 0 top, 1 right, 2 bottom, 3 left. */
const NEIGHBOURS: readonly (readonly [number, number, number])[] = [
  [0, -1, 0],
  [1, 0, 1],
  [0, 1, 2],
  [-1, 0, 3],
];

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

function joinsWinterTrail(world: World, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= world.widthTiles || y >= world.heightTiles)
    return false;
  const next = world.tiles[y * world.widthTiles + x];
  return next === TILE.path || next === TILE.door;
}

function bordersSnow(world: World, x: number, y: number): boolean {
  if (x < 0 || y < 0 || x >= world.widthTiles || y >= world.heightTiles)
    return false;
  const tile = world.tiles[y * world.widthTiles + x];
  return tile === TILE.snow || tile === TILE.tree;
}

const CORNERS = [
  [-1, -1, 3, 0],
  [-1, 1, 3, 2],
  [1, -1, 1, 0],
  [1, 1, 1, 2],
] as const;

function drawWinterTrail(
  g: CanvasRenderingContext2D,
  world: World,
  tx: number,
  ty: number,
  variant: number,
  trim: ReturnType<typeof createTrailTransitionArt>,
): void {
  const { tileSize: size } = world;
  const x = tx * size;
  const y = ty * size;
  const palette = WINTER_TRAIL_PALETTE;
  g.fillStyle = palette.base;
  g.fillRect(x, y, size, size);
  let sides = 0;
  for (const [dx, dy, side] of NEIGHBOURS) {
    if (joinsWinterTrail(world, tx + dx, ty + dy)) sides |= 1 << side;
  }
  for (const [dx, dy, side] of NEIGHBOURS) {
    if (sides & (1 << side)) continue;
    if (bordersSnow(world, tx + dx, ty + dy)) {
      g.drawImage(trim.edges[variant & 1][side], x, y, size, size);
      continue;
    }
    const vertical = dx !== 0;
    for (let offset = 0; offset < size; offset += 2) {
      const run = Math.floor(offset / 4);
      const depth =
        1 + Math.floor(tileHash(tx + dx, ty + dy, run + side * 5) * 3);
      const along = Math.min(2, size - offset);
      const sx = x + (vertical ? (dx > 0 ? size - depth : 0) : offset);
      const sy = y + (vertical ? offset : dy > 0 ? size - depth : 0);
      g.fillStyle = palette.shoulder;
      g.fillRect(sx, sy, vertical ? depth : along, vertical ? along : depth);
      g.fillStyle = palette.rim;
      g.fillRect(
        dx > 0 ? x + size - 1 : sx,
        dy > 0 ? y + size - 1 : sy,
        vertical ? 1 : along,
        vertical ? along : 1,
      );
    }
  }
  for (const [dx, dy, horizontal, vertical] of CORNERS) {
    const joinsHorizontal = sides & (1 << horizontal);
    const joinsVertical = sides & (1 << vertical);
    const outer = !joinsHorizontal && !joinsVertical;
    const inner =
      joinsHorizontal &&
      joinsVertical &&
      !joinsWinterTrail(world, tx + dx, ty + dy);
    if (!outer && !inner) continue;
    if (inner && bordersSnow(world, tx + dx, ty + dy)) {
      const rotation = dy < 0 ? Number(dx > 0) : dx > 0 ? 2 : 3;
      g.drawImage(trim.corners[rotation], x, y, size, size);
      continue;
    }
    const radius = Math.min(outer ? 5 : 3, size);
    for (let row = 0; row < radius; row++) {
      const width = radius - row;
      const sx = dx < 0 ? x : x + size - width;
      const sy = dy < 0 ? y + row : y + size - 1 - row;
      g.fillStyle = outer ? palette.rim : palette.shoulder;
      g.fillRect(sx, sy, width, 1);
      g.fillStyle = outer ? palette.shoulder : palette.rim;
      g.fillRect(dx < 0 ? sx + width - 1 : sx, sy, 1, 1);
    }
  }
  if (variant === 1 || variant === 3) {
    g.fillStyle = palette.detail;
    g.fillRect(x + 3 + variant, y + 5 + variant, 2, 1);
  }
}

/** Bakes the static terrain underneath the element tilemap. */
export function bakeWorldCanvas(
  world: World,
  art: TileArt,
  snow: HTMLCanvasElement | null,
): HTMLCanvasElement {
  const size = world.tileSize;
  const canvas = document.createElement("canvas");
  canvas.width = world.widthTiles * size;
  canvas.height = world.heightTiles * size;
  const g = canvas.getContext("2d");
  if (!g) throw new Error("Canvas 2D is unavailable.");
  g.imageSmoothingEnabled = false;
  const winter = world.textureKey !== ETERNAL_TEXTURE_KEY;
  const trim = winter ? createTrailTransitionArt() : null;
  const edgeColor = winter ? WINTER_EDGE_COLOR : EDGE_COLOR;
  const tuftRate = winter ? 0.025 : 0.06;
  // Reuse bake-local canvases before the VFX API normalizes colors and builds cache keys.
  const ground = new Map<typeof SNOW, HTMLCanvasElement[]>();
  const edges: HTMLCanvasElement[] = [];
  const tufts: HTMLCanvasElement[] = [];
  for (let ty = 0; ty < world.heightTiles; ty++) {
    for (let tx = 0; tx < world.widthTiles; tx++) {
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
