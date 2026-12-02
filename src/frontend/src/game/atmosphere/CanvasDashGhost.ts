import Phaser from "phaser";
import { ATMOSPHERE_PRESETS } from "./atmospherePresets";

const { dashGhost } = ATMOSPHERE_PRESETS;

// Phaser's Canvas renderer ignores Image tint. Bake one frame into each pooled ghost.
export class CanvasDashGhost extends Phaser.GameObjects.Image {
  private readonly canvas = document.createElement("canvas");
  private readonly context = this.canvas.getContext("2d");
  private tintedFrame: Phaser.Textures.Frame | null = null;

  snapshotTint(tint = dashGhost.tint): void {
    const frame = this.frame;
    const { image } = frame.source;
    const { cutX, cutY, cutWidth, cutHeight } = frame;
    this.tintedFrame = null;
    if (
      !this.context ||
      !image ||
      image instanceof Uint8Array ||
      !cutWidth ||
      !cutHeight
    )
      return;

    this.canvas.width = cutWidth;
    this.canvas.height = cutHeight;
    const context = this.context;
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
    context.fillStyle = `#${tint.toString(16).padStart(6, "0")}`;
    context.fillRect(0, 0, cutWidth, cutHeight);

    const tintedFrame = frame.clone();
    tintedFrame.customPivot = frame.customPivot;
    tintedFrame.source = Object.create(frame.source);
    tintedFrame.source.image = this.canvas;
    Object.assign(tintedFrame.canvasData, { x: 0, y: 0 });
    this.tintedFrame = tintedFrame;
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
      this.tintedFrame ?? image.frame,
      camera,
      parentMatrix,
    );
  }

  destroy(fromScene?: boolean): void {
    super.destroy(fromScene);
    this.tintedFrame = null;
    this.canvas.width = this.canvas.height = 0;
  }
}
