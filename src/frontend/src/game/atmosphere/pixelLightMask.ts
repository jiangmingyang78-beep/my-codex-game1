import type { LightGrid } from "@/systems/world/lightGrid";

export function nightMaskEraseAlpha(level: number): number {
  return level <= 2 ? 0.025 * level : 0.18 + (0.65 * level) / 15;
}

/** Compose the cached night texture from the same per-source occluded cells used by AI. */
export function eraseLitPixels(
  g: CanvasRenderingContext2D,
  grid: LightGrid,
  view: { x: number; y: number; width: number; height: number },
) {
  g.globalCompositeOperation = "destination-out";
  grid.forEachLitTile(view, (x, y, level) => {
    g.globalAlpha = nightMaskEraseAlpha(level);
    g.fillRect(x - view.x, y - view.y, grid.tileSize, grid.tileSize);
  });
  g.globalAlpha = 1;
  g.globalCompositeOperation = "source-over";
}
