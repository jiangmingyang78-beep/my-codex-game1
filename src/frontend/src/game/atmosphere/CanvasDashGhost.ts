import Phaser from "phaser";
import { ATMOSPHERE_PRESETS } from "./atmospherePresets";

const { dashGhost } = ATMOSPHERE_PRESETS;
export const DASH_GHOST_TINTS = { ink: 0x322731, gold: 0xffd43b } as const;
const tintCss = new Map(
  [dashGhost.tint, DASH_GHOST_TINTS.ink, DASH_GHOST_TINTS.gold].map((tint) => [
    tint,
    `#${tint.toString(16).padStart(6, "0")}`,
  ]),
);

// Phaser's Canvas renderer ignores Image tint. Bake one frame into each pooled ghost.
export class CanvasDashGhost extends Phaser.GameObjects.Image {
  private readonly canvas = document.createElement("canvas");
  private readonly context = this.canvas.getContext("2d");
  private readonly tintFrame = this.frame.clone();
  private tinted = false;

  constructor(scene: Phaser.Scene, x: number, y: number, key: string) {
    super(scene, x, y, key);
    this.tintFrame.source = Object.create(this.frame.source);
    this.tintFrame.source.image = this.canvas;
  }

  snapshotTint(tint = dashGhost.tint): void {
    const context = this.context;
    const frame = this.frame;
    const { image } = frame.source;
    const { cutX, cutY, cutWidth, cutHeight } = frame;
    this.tinted = false;
    if (
      !context ||
      !image ||
      image instanceof Uint8Array ||
      !cutWidth ||
      !cutHeight
    )
      return;

    if (this.canvas.width !== cutWidth || this.canvas.height !== cutHeight) {
      this.canvas.width = cutWidth;
      this.canvas.height = cutHeight;
    }
    context.globalAlpha = 1;
    context.globalCompositeOperation = "source-over";
    context.clearRect(0, 0, cutWidth, cutHeight);
    context.drawImage(
      image,
      cutX,
      cutY,
      cutWidth,
      cutHeight,
      0,
      0,
      cutWidth,
      cutHeight,
    );
    context.globalCompositeOperation = "source-atop";
    context.globalAlpha = 0.65;
    context.fillStyle =
      tintCss.get(tint) ?? `#${tint.toString(16).padStart(6, "0")}`;
    context.fillRect(0, 0, cutWidth, cutHeight);

    const tinted = this.tintFrame;
    tinted.customPivot = frame.customPivot;
    tinted.source.resolution = frame.source.resolution;
    tinted.source.scaleMode = frame.source.scaleMode;
    tinted.setSize(cutWidth, cutHeight);
    tinted.setTrim(
      frame.realWidth,
      frame.realHeight,
      frame.x,
      frame.y,
      cutWidth,
      cutHeight,
    );
    this.tinted = true;
  }

  renderCanvas(
    renderer: Phaser.Renderer.Canvas.CanvasRenderer,
    image: Phaser.GameObjects.Image,
    camera: Phaser.Cameras.Scene2D.Camera,
    parentMatrix?: Phaser.GameObjects.Components.TransformMatrix,
  ): void {
    camera.addToRenderList(image);
    renderer.batchSprite(
      image,
      this.tinted ? this.tintFrame : image.frame,
      camera,
      parentMatrix,
    );
  }

  destroy(fromScene?: boolean): void {
    this.tintFrame.destroy();
    this.canvas.width = this.canvas.height = 0;
    super.destroy(fromScene);
  }
}
