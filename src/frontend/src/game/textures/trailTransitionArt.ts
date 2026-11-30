import art from "@/data/trailTransitionArt.json";
import { TERRAIN_TILE_SIZE as SIZE } from "./terrainTileArt";

function rotations(rows: string[]): HTMLCanvasElement[] {
  const palette: Record<string, string> = art.ink;
  return Array.from({ length: 4 }, (_, rotation) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = SIZE;
    const g = canvas.getContext("2d");
    if (!g) throw new Error("Canvas 2D is unavailable.");
    for (let y = 0; y < rows.length; y++) {
      for (let x = 0; x < rows[y].length; x++) {
        const color = palette[rows[y][x]];
        if (!color) continue;
        let u = x;
        let v = y;
        for (let turn = 0; turn < rotation; turn++) [u, v] = [SIZE - 1 - v, u];
        g.fillStyle = color;
        g.fillRect(u, v, 1, 1);
      }
    }
    return canvas;
  });
}

export function createTrailTransitionArt() {
  return { edges: art.edges.map(rotations), corners: rotations(art.inner) };
}
