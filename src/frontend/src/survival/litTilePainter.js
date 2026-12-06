import { lerp } from "../systems/survival/survivalNoise.ts";
import { SIZE, clamp, dayStages, rgb } from "./config.js";

const blendStageColor = (from, to, field, blend) =>
  from[field].map((value, i) => lerp(value, to[field][i], blend));

export function createLightAt(DAY_SECONDS, getClock) {
  let lastLight;
  return function lightAt(seconds) {
    const { duskStart, nightStart } = getClock();
    if (
      lastLight?.seconds === seconds &&
      lastLight.duskStart === duskStart &&
      lastLight.nightStart === nightStart
    )
      return lastLight.value;
    const elapsed = ((seconds % DAY_SECONDS) + DAY_SECONDS) % DAY_SECONDS;
    const step =
      elapsed < duskStart
        ? (4 * elapsed) / duskStart
        : elapsed < nightStart
          ? 4 + (2 * (elapsed - duskStart)) / (nightStart - duskStart)
          : 6 + (2 * (elapsed - nightStart)) / (DAY_SECONDS - nightStart);
    const index = Math.floor(step);
    const a = dayStages[index];
    const b = dayStages[(index + 1) % dayStages.length];
    const blend = clamp((step - index - 0.13) / 0.87, 0, 1);
    const ease = blend * blend * blend * (blend * (blend * 6 - 15) + 10);
    const value = {
      name: a.name,
      ambient: blendStageColor(a, b, "ambient", ease),
      sky: blendStageColor(a, b, "sky", ease),
      sx: lerp(a.sx, b.sx, ease),
      sy: lerp(a.sy, b.sy, ease),
      shade: lerp(a.shade, b.shade, ease),
      glow: lerp(a.glow, b.glow, ease),
    };
    lastLight = { seconds, duskStart, nightStart, value };
    return value;
  };
}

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
