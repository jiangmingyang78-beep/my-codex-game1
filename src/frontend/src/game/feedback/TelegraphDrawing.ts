import { BOSS_CONTACT_PX } from "@/systems/combat/bossCombat";
import Phaser from "phaser";
import type { TelegraphPreset } from "./combatFeelPresets";

const OUTLINE_PAD = 2;
export const PERFECT_PARRY_COLOR = 0xffd887;

type LinearView = {
  fill: Phaser.GameObjects.Image;
  progress: Phaser.GameObjects.Image;
  outline: Phaser.GameObjects.Image;
};

function color(value: number): string {
  return `#${value.toString(16).padStart(6, "0")}`;
}

/** Keeps the original painter order across textured strips and Graphics paths. */
export class TelegraphDrawing {
  private readonly layer: Phaser.GameObjects.Layer;
  private readonly prefix = `telegraph-${Phaser.Utils.String.UUID()}`;
  private readonly fillTexture: Phaser.Textures.CanvasTexture | null;
  private readonly outlines = new Map<number, Phaser.Textures.CanvasTexture>();
  private readonly strips: LinearView[] = [];
  private readonly paths: Phaser.GameObjects.Graphics[] = [];
  private readonly quad = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ];
  private stripCount = 0;
  private pathCount = 0;
  private drawnStrips = 0;
  private drawnPaths = 0;
  private depth = 0;
  private activePath: Phaser.GameObjects.Graphics | null = null;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly opts: TelegraphPreset,
  ) {
    this.layer = scene.add.layer().setDepth(opts.groundDepth);
    if (scene.game.renderer.type !== Phaser.WEBGL) {
      this.fillTexture = null;
      return;
    }
    const ctx = this.makeTextureContext(1, 1);
    ctx.fillStyle = color(opts.fillColor);
    ctx.fillRect(0, 0, 1, 1);
    this.fillTexture = this.registerTexture("fill", ctx.canvas);
  }

  begin(): void {
    this.stripCount = 0;
    this.pathCount = 0;
    this.depth = 0;
    this.activePath = null;
  }

  path(): Phaser.GameObjects.Graphics {
    if (this.activePath) return this.activePath;
    let path = this.paths[this.pathCount++];
    if (!path) {
      path = new Phaser.GameObjects.Graphics(this.scene);
      this.layer.add(path);
      this.paths.push(path);
    }
    path.clear().setVisible(true);
    this.order(path);
    this.activePath = path;
    return path;
  }

  linear(
    x: number,
    y: number,
    ux: number,
    uy: number,
    length: number,
    progress: number,
    committing: boolean,
    perfect = false,
  ): void {
    const fillTexture = this.fillTexture;
    if (!fillTexture) {
      this.linearPath(x, y, ux, uy, length, progress, committing, perfect);
      return;
    }
    this.activePath = null;
    const outline = this.outlines.get(length) ?? this.bakeOutline(length);
    let strip = this.strips[this.stripCount++];
    if (!strip) {
      strip = {
        fill: this.image(fillTexture).setAlpha(this.opts.fillAlpha),
        progress: this.image(fillTexture).setAlpha(this.opts.progressAlpha),
        outline: this.image(fillTexture),
      };
      this.strips.push(strip);
    }
    const frame = outline.get(
      perfect ? "perfect" : committing ? "commit" : "normal",
    );
    if (strip.outline.frame !== frame) {
      strip.outline
        .setTexture(outline.key, frame.name)
        .setDisplayOrigin(OUTLINE_PAD, OUTLINE_PAD + this.opts.lineWidthPx / 2);
    }
    const angle = Math.atan2(uy, ux);
    strip.fill.setDisplaySize(length, this.opts.lineWidthPx).setVisible(true);
    strip.outline.setVisible(true);
    strip.progress
      .setDisplaySize(length * progress, this.opts.lineWidthPx)
      .setVisible(progress > 0);
    strip.fill.setPosition(x, y).setRotation(angle);
    strip.progress.setPosition(x, y).setRotation(angle);
    strip.outline.setPosition(x, y).setRotation(angle);
    this.order(strip.fill);
    this.order(strip.progress);
    this.order(strip.outline);
  }

  iceRamLane(
    x: number,
    y: number,
    ux: number,
    uy: number,
    length: number,
    progress: number,
    committing: boolean,
  ): void {
    this.linearPath(x, y, ux, uy, length, progress, committing, false, true);
  }

  end(): void {
    for (let i = this.pathCount; i < this.drawnPaths; i++)
      this.paths[i].setVisible(false);
    for (let i = this.stripCount; i < this.drawnStrips; i++) {
      const { fill, progress, outline } = this.strips[i];
      fill.setVisible(false);
      progress.setVisible(false);
      outline.setVisible(false);
    }
    this.drawnPaths = this.pathCount;
    this.drawnStrips = this.stripCount;
  }

  destroy(): void {
    this.layer.destroy();
    if (this.fillTexture) this.scene.textures.remove(this.fillTexture);
    for (const texture of this.outlines.values())
      this.scene.textures.remove(texture);
    this.outlines.clear();
  }

  private linearPath(
    x: number,
    y: number,
    ux: number,
    uy: number,
    length: number,
    progress: number,
    committing: boolean,
    perfect: boolean,
    iceRam = false,
  ): void {
    const path = this.path();
    const hw = iceRam ? BOSS_CONTACT_PX : this.opts.lineWidthPx / 2;
    const offsetX = -uy * hw;
    const offsetY = ux * hw;
    const quad = this.quad;
    quad[0].x = Math.round(x + offsetX);
    quad[0].y = Math.round(y + offsetY);
    quad[3].x = Math.round(x - offsetX);
    quad[3].y = Math.round(y - offsetY);
    const endX = x + ux * length;
    const endY = y + uy * length;
    this.setQuadEnd(endX, endY, offsetX, offsetY);
    path
      .fillStyle(this.opts.fillColor, this.opts.fillAlpha)
      .fillPoints(quad, true);
    if (progress > 0) {
      this.setQuadEnd(
        x + ux * (length * progress),
        y + uy * (length * progress),
        offsetX,
        offsetY,
      );
      path
        .fillStyle(this.opts.fillColor, this.opts.progressAlpha)
        .fillPoints(quad, true);
      this.setQuadEnd(endX, endY, offsetX, offsetY);
    }
    const border = perfect
      ? PERFECT_PARRY_COLOR
      : committing
        ? this.opts.commitFlashColor
        : this.opts.borderColor;
    // The dark outer rail stays distinct beside the torch and the inner rail reads over dark snow.
    path
      .lineStyle(4, iceRam ? 0x16202f : this.opts.outlineColor)
      .strokePoints(quad, true);
    path
      .lineStyle(2, iceRam && !committing ? 0xf6dbac : border)
      .strokePoints(quad, true);
  }

  private setQuadEnd(x: number, y: number, offsetX: number, offsetY: number) {
    this.quad[1].x = Math.round(x + offsetX);
    this.quad[1].y = Math.round(y + offsetY);
    this.quad[2].x = Math.round(x - offsetX);
    this.quad[2].y = Math.round(y - offsetY);
  }

  private order(
    object: Phaser.GameObjects.Graphics | Phaser.GameObjects.Image,
  ) {
    const depth = this.depth++;
    if (object.depth !== depth) object.setDepth(depth);
  }

  private image(
    texture: Phaser.Textures.CanvasTexture,
  ): Phaser.GameObjects.Image {
    const image = new Phaser.GameObjects.Image(this.scene, 0, 0, texture);
    this.layer.add(image);
    return image.setOrigin(0, 0.5);
  }

  private makeTextureContext(width: number, height: number) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("Failed to create telegraph canvas");
    return ctx;
  }

  private registerTexture(
    suffix: string,
    canvas: HTMLCanvasElement,
  ): Phaser.Textures.CanvasTexture {
    // Register after painting; Phaser uploads the canvas on registration.
    const texture = this.scene.textures.addCanvas(
      `${this.prefix}-${suffix}`,
      canvas,
    );
    if (!texture)
      throw new Error(
        `Failed to create telegraph texture ${suffix} (${canvas.width}×${canvas.height})`,
      );
    return texture;
  }

  private bakeOutline(length: number): Phaser.Textures.CanvasTexture {
    const lineWidth = this.opts.lineWidthPx;
    const width = Math.ceil(length) + 2 * OUTLINE_PAD;
    const height = Math.ceil(lineWidth) + 2 * OUTLINE_PAD;
    const ctx = this.makeTextureContext(width, 3 * height);
    const outlineColor = color(this.opts.outlineColor);
    const draw = (y: number, border: number) => {
      ctx.lineWidth = 4;
      ctx.strokeStyle = outlineColor;
      ctx.strokeRect(OUTLINE_PAD, y + OUTLINE_PAD, length, lineWidth);
      ctx.lineWidth = 2;
      ctx.strokeStyle = color(border);
      ctx.strokeRect(OUTLINE_PAD, y + OUTLINE_PAD, length, lineWidth);
    };
    draw(0, this.opts.borderColor);
    draw(height, this.opts.commitFlashColor);
    draw(2 * height, PERFECT_PARRY_COLOR);
    const texture = this.registerTexture(`outline-${length}`, ctx.canvas);
    texture.add("normal", 0, 0, 0, width, height);
    texture.add("commit", 0, 0, height, width, height);
    texture.add("perfect", 0, 0, 2 * height, width, height);
    this.outlines.set(length, texture);
    return texture;
  }
}
