import { SIZE, rgb } from "./config.js";

const weakPaint = [
  null,
  rgb([130, 118, 145], 0.02),
  rgb([130, 118, 145], 0.04),
];

export function createLitTilePainter() {
  let cached;
  return function paintLitTiles(ctx, grid, view, glow) {
    const { x, y, width, height } = view;
    const left = Math.floor(x / SIZE);
    const top = Math.floor(y / SIZE);
    const right = Math.ceil((x + width) / SIZE);
    const bottom = Math.ceil((y + height) / SIZE);
    const revision = grid.viewRevision(x, y, width, height);
    if (
      cached?.grid !== grid ||
      cached.revision !== revision ||
      cached.left !== left ||
      cached.top !== top ||
      cached.right !== right ||
      cached.bottom !== bottom
    ) {
      const bands = [];
      grid.forEachLitTile(view, (worldX, worldY, level) => {
        const band = Math.min(level, 3);
        let path = bands[band];
        if (!path) {
          path = new Path2D();
          bands[band] = path;
        }
        path.rect(worldX, worldY, SIZE, SIZE);
      });
      cached = { grid, revision, left, top, right, bottom, bands };
    }
    const { bands } = cached;
    if (!bands.length) return;
    ctx.save();
    ctx.translate(-x, -y);
    for (let band = 1; band <= 3; band++) {
      if (!bands[band]) continue;
      ctx.fillStyle =
        band === 3 ? rgb([255, 184, 100], glow * 0.05) : weakPaint[band];
      ctx.fill(bands[band]);
    }
    ctx.restore();
  };
}
