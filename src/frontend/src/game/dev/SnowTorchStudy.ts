import type { LightGrid } from "@/systems/world/lightGrid";
import { TILE, type World } from "@/systems/world/worldTypes";
import type Phaser from "phaser";
import { RENDER_DEPTH } from "../renderDepth";

const RADIUS = 46;
const bands = [
  { radius: 16, color: 0xffbf81, alpha: 0.28 },
  { radius: 31, color: 0xe1a26e, alpha: 0.18 },
  { radius: RADIUS, color: 0xbc805f, alpha: 0.095 },
] as const;

/** A snow-only comparison layer beneath sprites and falling flakes. */
export class SnowTorchStudy {
  private readonly paint: Phaser.GameObjects.Graphics;
  private stamp = "";

  constructor(scene: Phaser.Scene) {
    this.paint = scene.add
      .graphics()
      .setDepth(RENDER_DEPTH.fallingSnow - 0.125);
  }

  sync(
    world: World,
    grid: LightGrid,
    origin: { x: number; y: number },
    darkness: number,
    fuel: number,
  ): void {
    this.paint.setAlpha(Math.min(1, darkness / 0.8) * Math.sqrt(fuel));
    const cx = Math.round(origin.x);
    const cy = Math.round(origin.y);
    const revision = grid.viewRevision(
      cx - RADIUS,
      cy - RADIUS,
      RADIUS * 2,
      RADIUS * 2,
    );
    const stamp = `${cx}:${cy}:${revision}`;
    if (stamp === this.stamp) return;
    this.stamp = stamp;
    this.paint.clear();
    const { tileSize, widthTiles, heightTiles, tiles } = world;
    for (let dy = -RADIUS; dy <= RADIUS; dy++) {
      const y = cy + dy;
      const ty = Math.floor(y / tileSize);
      if (ty < 0 || ty >= heightTiles) continue;
      let run = -1;
      let start = -RADIUS;
      let previousTx = Number.NaN;
      let visibleSnow = false;
      for (let dx = -RADIUS; dx <= RADIUS + 1; dx++) {
        const tx = Math.floor((cx + dx) / tileSize);
        if (tx !== previousTx) {
          previousTx = tx;
          visibleSnow =
            tx >= 0 &&
            tx < widthTiles &&
            tiles[ty * widthTiles + tx] === TILE.snow &&
            grid.sourceVisible("held-torch", tx, ty);
        }
        const distance = dx * dx + dy * dy;
        const tone = visibleSnow
          ? bands.findIndex(({ radius }) => distance <= radius * radius)
          : -1;
        if (tone === run) continue;
        if (run !== -1) {
          const band = bands[run];
          this.paint
            .fillStyle(band.color, band.alpha)
            .fillRect(cx + start, y, dx - start, 1);
        }
        run = tone;
        start = dx;
      }
    }
  }

  destroy(): void {
    this.paint.destroy();
  }
}
