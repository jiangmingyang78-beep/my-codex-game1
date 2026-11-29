export interface GridCell {
  x: number;
  y: number;
}

export interface GridBounds {
  widthTiles: number;
  heightTiles: number;
}

export const DUAL_MASK_COUNT = 16;
export const DUAL_OVERLAYS = ["scorched", "water", "ice"] as const;
export type DualSurface = "snow" | (typeof DUAL_OVERLAYS)[number];

const CORNERS = [
  [-1, -1, 8],
  [0, -1, 4],
  [-1, 0, 2],
  [0, 0, 1],
] as const;

export function insideGrid(x: number, y: number, bounds: GridBounds): boolean {
  return x >= 0 && y >= 0 && x < bounds.widthTiles && y < bounds.heightTiles;
}

/** The render cell is centered on the intersection of these four logical tiles. */
export function getDualMask(
  vx: number,
  vy: number,
  bounds: GridBounds,
  hasSurface: (gx: number, gy: number) => boolean,
): number {
  let mask = 0;
  for (const [dx, dy, bit] of CORNERS) {
    const x = vx + dx;
    const y = vy + dy;
    if (insideGrid(x, y, bounds) && hasSurface(x, y)) mask |= bit;
  }
  return mask;
}

export function getAffectedDualCells(gx: number, gy: number): GridCell[] {
  return [
    { x: gx, y: gy },
    { x: gx + 1, y: gy },
    { x: gx, y: gy + 1 },
    { x: gx + 1, y: gy + 1 },
  ];
}
