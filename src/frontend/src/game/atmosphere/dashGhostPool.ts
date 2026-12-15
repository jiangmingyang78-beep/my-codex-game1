import Phaser from "phaser";
import { InkBrushStroke } from "../../features/ink/view/fx/inkBrushStroke";
import { RENDER_DEPTH } from "../renderDepth";
import { CanvasDashGhost, DASH_GHOST_TINTS } from "./CanvasDashGhost";
import { ATMOSPHERE_PRESETS } from "./atmospherePresets";

const { dashGhost } = ATMOSPHERE_PRESETS;
const { ink: inkTint, gold } = DASH_GHOST_TINTS;
type HeroImage = Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;

/** Owns both renderers' figure snapshots and the ink trail segments that fade over them. */
export class DashGhostPool {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly brush = new InkBrushStroke();
  private readonly ghosts;
  private cursor = 0;
  private delay = 0;
  private lastX = 0;
  private lastY = 0;
  private dirX = 0;
  private dirY = 0;
  private drawing = false;
  private readonly interval: number;

  constructor(scene: Phaser.Scene, reducedMotion: boolean) {
    const canvas = scene.game.renderer.type === Phaser.CANVAS;
    this.graphics = scene.add
      .graphics()
      .setDepth(RENDER_DEPTH.dashGhost + 0.01);
    this.interval = dashGhost.spawnIntervalMs * (reducedMotion ? 3 : 1);
    this.ghosts = Array.from(
      { length: reducedMotion ? 2 : dashGhost.poolSize },
      () => ({
        image: (canvas
          ? scene.add.existing(new CanvasDashGhost(scene, 0, 0, "__WHITE"))
          : scene.add.image(0, 0, "__WHITE")
        )
          .setDepth(RENDER_DEPTH.dashGhost)
          .setVisible(false),
        life: 0,
        alpha: 0,
        x: 0,
        y: 0,
        dx: 0,
        dy: 0,
        turn: 0,
        speed: 0,
      }),
    );
  }

  reset(): void {
    this.delay = 0;
    this.drawing = false;
  }

  dash(
    sprite: HeroImage,
    dtMs: number,
    ink: boolean,
    ox: number,
    oy: number,
  ): void {
    if (this.delay > 0) this.delay -= Math.max(0, dtMs);
    if (this.delay > 0) return;
    this.delay = this.interval + (this.delay % this.interval);
    const x = this.drawing ? this.lastX : ox;
    const y = this.drawing ? this.lastY : oy;
    const dx = sprite.x - x;
    const dy = sprite.y - y;
    const len = Math.hypot(dx, dy);
    const ux = len ? dx / len : 0;
    const uy = len ? dy / len : 0;
    const turn = this.drawing ? this.dirX * uy - this.dirY * ux : 0;
    const ghost = this.stamp(
      sprite,
      sprite.x,
      sprite.y,
      ink ? 0.22 : dashGhost.startAlpha,
      ink ? inkTint : dashGhost.tint,
    );
    if (ink && len > 0) {
      ghost.x = x - ux * 7;
      ghost.y = y - uy * 7 - 5;
      ghost.dx = dx + ux * 7;
      ghost.dy = dy + uy * 7;
      ghost.turn = turn;
      ghost.speed =
        (len * 1000) / (this.drawing ? this.interval : Math.max(16, dtMs));
    }
    this.lastX = sprite.x;
    this.lastY = sprite.y;
    this.dirX = ux;
    this.dirY = uy;
    this.drawing = true;
  }

  counter(
    sprite: HeroImage,
    x: number,
    y: number,
    ox: number,
    oy: number,
  ): void {
    this.stamp(sprite, ox, oy, 0.68, gold);
    this.stamp(sprite, ox + (x - ox) * 0.45, oy + (y - oy) * 0.45, 0.52, gold);
  }

  private stamp(
    sprite: HeroImage,
    x: number,
    y: number,
    alpha: number,
    tint: number,
  ) {
    const slot = this.ghosts[this.cursor];
    this.cursor = (this.cursor + 1) % this.ghosts.length;
    slot.life = dashGhost.fadeDurationMs;
    slot.alpha = alpha;
    slot.dx = slot.dy = 0;
    slot.image
      .setFrame(sprite.frame)
      .setPosition(Math.round(x), Math.round(y))
      .setOrigin(sprite.originX, sprite.originY)
      .setScale(sprite.scaleX, sprite.scaleY)
      .setFlip(sprite.flipX, sprite.flipY)
      .setRotation(sprite.rotation)
      .setScrollFactor(sprite.scrollFactorX, sprite.scrollFactorY)
      .setTint(tint)
      .setAlpha(alpha)
      .setVisible(true);
    if (slot.image instanceof CanvasDashGhost) slot.image.snapshotTint(tint);
    return slot;
  }

  update(dtMs: number): void {
    if (this.graphics.commandBuffer.length) this.graphics.clear();
    for (let i = 0; i < this.ghosts.length; i++) {
      const slot = this.ghosts[i];
      if (slot.life <= 0) continue;
      slot.life = Math.max(0, slot.life - dtMs);
      const fade = slot.life / dashGhost.fadeDurationMs;
      slot.image.setAlpha(slot.alpha * fade);
      const visible = fade > 0;
      if (slot.image.visible !== visible) slot.image.setVisible(visible);
      if (fade > 0 && (slot.dx || slot.dy)) {
        this.brush.sweep(
          this.graphics,
          slot.x,
          slot.y,
          slot.dx,
          slot.dy,
          fade * 0.82,
          2.4 + Math.min(2.4, slot.speed / 240),
          slot.speed,
          slot.turn,
        );
      }
    }
  }

  destroy(): void {
    this.graphics.destroy();
    for (const slot of this.ghosts) slot.image.destroy();
  }
}
