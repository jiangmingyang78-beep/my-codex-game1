import sheet from "@/assets/vfx/short-cut.png";
import Phaser from "phaser";
import { InkBrushStroke } from "../../features/ink/view/fx/inkBrushStroke";
import { ATMOSPHERE_PRESETS } from "./atmospherePresets";

const { slash } = ATMOSPHERE_PRESETS;

const KEY = "adventure-short-cut";
const FRAME = 48;
const COUNT = 5;
const ART_RADIUS = 22;

export function preloadShortSlash(scene: Phaser.Scene): void {
  scene.load.spritesheet(KEY, sheet, { frameWidth: FRAME, frameHeight: FRAME });
}

/** A sprite substitution for the existing slash timer and facing. */
export function createShortSlashSprite(scene: Phaser.Scene, depth: number) {
  if (!scene.textures.exists(KEY)) return undefined;
  const image = scene.add.image(0, 0, KEY, 0).setDepth(depth).setVisible(false);
  image.texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
  return {
    draw(
      x: number,
      y: number,
      facing: number,
      radius: number,
      progress: number,
    ) {
      if (progress >= 1) {
        if (image.visible) image.setVisible(false);
        return;
      }
      const frame = Math.floor(progress * COUNT);
      const activeFrame = image.frame.name as string | number;
      if (activeFrame !== frame && activeFrame !== String(frame))
        image.setFrame(frame);
      if (image.originX !== 0.5 || image.originY !== 0.5) image.setOrigin(0.5);
      if (image.x !== x || image.y !== y) image.setPosition(x, y);
      if (image.rotation !== facing) image.setRotation(facing);
      const scale = radius / ART_RADIUS;
      if (image.scaleX !== scale || image.scaleY !== scale)
        image.setScale(scale);
      if (!image.visible) image.setVisible(true);
    },
    destroy: () => image.destroy(),
  };
}

/** Shares the swing timer between sprite art, the pixel arc and the ink brush. */
export class SlashPresentation {
  private readonly graphics: Phaser.GameObjects.Graphics;
  private readonly sprite?: ReturnType<typeof createShortSlashSprite>;
  private readonly brush = new InkBrushStroke();

  constructor(scene: Phaser.Scene, depth: number, highlight: boolean) {
    this.graphics = scene.add.graphics().setDepth(depth);
    if (highlight) this.sprite = createShortSlashSprite(scene, depth);
  }

  draw(
    x: number,
    y: number,
    angle: number,
    radius: number,
    halfArc: number,
    progress: number,
    highlight: boolean,
    reducedMotion: boolean,
    ink: boolean,
    speed: number,
    turn: number,
  ): void {
    const g = this.graphics;
    if (g.commandBuffer.length > 0) g.clear();
    if (ink) {
      this.sprite?.draw(x, y, angle, radius, 1);
      if (progress < 1)
        this.brush.arc(
          g,
          x,
          y - 4,
          radius,
          angle,
          halfArc,
          progress,
          speed,
          turn,
          reducedMotion,
        );
      return;
    }
    if (this.sprite) {
      this.sprite.draw(x, y, angle, radius, progress);
      return;
    }
    this.drawPixelArc(
      g,
      x,
      y,
      angle,
      radius,
      halfArc,
      progress,
      highlight,
      reducedMotion,
    );
  }

  private drawPixelArc(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    facing: number,
    radius: number,
    halfArc: number,
    progress: number,
    highlight: boolean,
    reducedMotion: boolean,
  ): void {
    if (progress >= 1) return;

    const head = reducedMotion ? halfArc : halfArc * (-0.6 + 1.6 * progress);
    const tail = reducedMotion
      ? -halfArc
      : Math.max(-halfArc, head - halfArc * 1.35);
    const cos = Math.cos(facing);
    const sin = Math.sin(facing);
    const alpha = 1 - progress;
    const thickness = Math.min(5, Math.max(1, radius * 0.23));
    const innerRadiusSq = Math.max(0, radius - thickness) ** 2;
    const outerRadiusSq = radius ** 2;
    const extent = Math.ceil(radius);

    // Batch consecutive pixels of the same color. Both renderers get integer-edged bands.
    for (let dy = -extent; dy < extent; dy++) {
      let spanStart = -extent;
      let spanColor = 0;
      const py = dy + 0.5;
      for (let dx = -extent; dx <= extent; dx++) {
        const px = dx + 0.5;
        const distanceSq = px * px + py * py;
        let color = 0;
        if (distanceSq >= innerRadiusSq && distanceSq <= outerRadiusSq) {
          const angle = Math.atan2(py * cos - px * sin, px * cos + py * sin);
          if (angle >= tail && angle <= head) {
            const taper = Math.sin((Math.PI * (angle - tail)) / (head - tail));
            const inset = radius - Math.sqrt(distanceSq);
            const width = thickness * (0.2 + 0.8 * taper);
            if (inset <= width)
              color = inset < width * 0.45 ? slash.coreColor : slash.trailColor;
          }
        }
        if (color === spanColor) continue;
        if (spanColor !== 0) {
          const core = spanColor === slash.coreColor;
          g.fillStyle(
            highlight && core ? slash.highlightColor : spanColor,
            highlight && core ? 0.96 : core ? alpha : alpha * 0.72,
          ).fillRect(x + spanStart, y + dy, dx - spanStart, 1);
        }
        spanColor = color;
        spanStart = dx;
      }
    }
  }

  destroy(): void {
    this.graphics.destroy();
    this.sprite?.destroy();
  }
}
