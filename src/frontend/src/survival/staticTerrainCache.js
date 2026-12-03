import { SIZE } from "./config.js";
import { makeCanvas } from "./terrainSprites.js";

export function drawTerrainDither(ctx, tile, edgeDither) {
  const { type, edge, x, y } = tile;
  if (type === 5 || type === 9) return;
  for (let i = 0; i < 4; i++) {
    if (edge.dith[i]) ctx.drawImage(edgeDither(edge.dith[i], i), x, y);
  }
}

function intersection(a, b) {
  const x0 = Math.max(a.x0, b.x0);
  const y0 = Math.max(a.y0, b.y0);
  const x1 = Math.min(a.x1, b.x1);
  const y1 = Math.min(a.y1, b.y1);
  return x0 <= x1 && y0 <= y1 ? { x0, y0, x1, y1 } : null;
}

function* exposedBounds(bounds, shared) {
  if (!shared) {
    yield bounds;
    return;
  }
  const { x0, y0, x1, y1 } = bounds;
  if (y0 < shared.y0) yield { x0, y0, x1, y1: shared.y0 - 1 };
  if (shared.y1 < y1) yield { x0, y0: shared.y1 + 1, x1, y1 };
  if (x0 < shared.x0)
    yield { x0, y0: shared.y0, x1: shared.x0 - 1, y1: shared.y1 };
  if (shared.x1 < x1)
    yield { x0: shared.x1 + 1, y0: shared.y0, x1, y1: shared.y1 };
}

function includesTile(bounds, { tx, ty }) {
  return (
    tx >= bounds.x0 && tx <= bounds.x1 && ty >= bounds.y0 && ty <= bounds.y1
  );
}

// Reuse the previous overlap, but never across a world or terrain change.
export function createStaticTerrainCache() {
  let snapshot;
  let spare;
  return {
    prepare(state, bounds, walkTiles, groundTexture, edgeDither) {
      const { x0, y0, x1, y1 } = bounds;
      const revision = state.survival.removed.length;
      const world = state.seededWorld;
      const prior =
        snapshot && snapshot.world === world && snapshot.revision === revision
          ? snapshot
          : null;
      if (
        prior &&
        x0 === prior.bounds.x0 &&
        y0 === prior.bounds.y0 &&
        x1 === prior.bounds.x1 &&
        y1 === prior.bounds.y1
      )
        return prior.layer;
      const shared = prior && intersection(prior.bounds, bounds);

      const columns = x1 - x0 + 1;
      const rows = y1 - y0 + 1;
      const width = columns * SIZE;
      const height = rows * SIZE;
      const canvas = spare ?? makeCanvas(width, height);
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      const g = canvas.getContext("2d");
      g.clearRect(0, 0, width, height);
      const slots = new Array(columns * rows);
      const collect = (tile) => {
        slots[(tile.ty - y0) * columns + tile.tx - x0] = tile;
      };
      if (shared) {
        const sharedWidth = (shared.x1 - shared.x0 + 1) * SIZE;
        const sharedHeight = (shared.y1 - shared.y0 + 1) * SIZE;
        g.drawImage(
          prior.layer.canvas,
          (shared.x0 - prior.bounds.x0) * SIZE,
          (shared.y0 - prior.bounds.y0) * SIZE,
          sharedWidth,
          sharedHeight,
          (shared.x0 - x0) * SIZE,
          (shared.y0 - y0) * SIZE,
          sharedWidth,
          sharedHeight,
        );
        for (const tile of prior.layer.tiles) {
          if (includesTile(shared, tile)) collect(tile);
        }
      }
      g.save();
      g.translate(-x0 * SIZE, -y0 * SIZE);
      for (const exposed of exposedBounds(bounds, shared)) {
        for (const tile of walkTiles(exposed)) {
          collect(tile);
          if (tile.type === 5) continue;
          const { land, detail, floor, variant, x, y } = tile;
          g.drawImage(groundTexture(land, detail, floor, variant), x, y);
          drawTerrainDither(g, tile, edgeDither);
        }
      }
      g.restore();
      spare = snapshot?.layer.canvas;
      const layer = { canvas, tiles: slots.filter(Boolean) };
      snapshot = { world, revision, bounds, layer };
      return layer;
    },
  };
}
