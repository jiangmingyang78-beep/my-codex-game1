import trailArt from "@/data/trailTransitionArt.json";
import { TILE, type World } from "@/systems";
import { TERRAIN_TILE_SIZE } from "./terrainTileArt";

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

export const createTrailTransitionArt = () => ({
  edges: trailArt.edges.map(trailRotations),
  corners: trailRotations(trailArt.inner),
});

export function tileHash(x: number, y: number, salt = 0): number {
  let v =
    Math.imul(x + 101, 374761393) ^
    Math.imul(y + 57, 668265263) ^
    Math.imul(salt + 13, 1274126177);
  v = (v ^ (v >>> 13)) >>> 0;
  return (v % 1009) / 1009;
}

export const WINTER_TRAIL_PALETTE = {
  base: "#b7a8a4",
  rim: "#b1bdcb",
  shoulder: "#9894a1",
  detail: "#a1999a",
};
/** Edge dither sides: 0 top, 1 right, 2 bottom, 3 left. */
export const NEIGHBOURS: readonly (readonly [number, number, number])[] = [
  [0, -1, 0],
  [1, 0, 1],
  [0, 1, 2],
  [-1, 0, 3],
];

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

export function drawWinterTrail(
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
