import { SIZE } from "./config.js";
import { makeCanvas } from "./terrainSprites.js";

export function drawTerrainDither(ctx, tile, edgeDither) {
  const { type, edge, x, y } = tile;
  if (type === 5 || type === 9) return;
  for (let i = 0; i < 4; i++) {
    if (edge.dith[i]) ctx.drawImage(edgeDither(edge.dith[i], i), x, y);
  }
}

// One bounded window. The current fractional scroll never enters its key.
export function createStaticTerrainCache() {
  let snapshot;
  let canvas;
  return {
    prepare(state, bounds, walkTiles, groundTexture, edgeDither) {
      const { x0, y0, x1, y1 } = bounds;
      const revision = state.survival.removed.length;
      if (
        snapshot?.world !== state.seededWorld ||
        snapshot?.revision !== revision ||
        snapshot?.x !== x0 ||
        snapshot?.y !== y0
      ) {
        const width = (x1 - x0 + 1) * SIZE;
        const height = (y1 - y0 + 1) * SIZE;
        canvas ??= makeCanvas(width, height);
        const g = canvas.getContext("2d");
        g.clearRect(0, 0, width, height);
        g.save();
        g.translate(-x0 * SIZE, -y0 * SIZE);
        const tiles = Array.from(walkTiles(bounds));
        for (const tile of tiles) {
          if (tile.type === 5) continue;
          const { land, detail, floor, variant, x, y } = tile;
          g.drawImage(groundTexture(land, detail, floor, variant), x, y);
          drawTerrainDither(g, tile, edgeDither);
        }
        g.restore();
        snapshot = { world: state.seededWorld, revision, x: x0, y: y0, tiles };
      }
      return { canvas, tiles: snapshot.tiles };
    },
  };
}
