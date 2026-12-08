import Phaser from "phaser";
import { RENDER_DEPTH } from "../../../../game/renderDepth";

const SIZE = 40;

/** The Canvas renderer uses four baked corner sprites, without a render target. */
export class InkBacklashCorners {
  private readonly key: string;
  private readonly camera: Phaser.Cameras.Scene2D.Camera;
  private readonly corners: Phaser.GameObjects.Image[];
  private readonly origin = new Phaser.Math.Vector2();
  private strength = 0;

  constructor(private readonly scene: Phaser.Scene) {
    this.camera = scene.cameras.main;
    this.key = `ink-backlash-corner:${scene.sys.settings.key}`;
    const texture = scene.textures.createCanvas(this.key, SIZE, SIZE);
    if (!texture) throw new Error("Could not create the ink corner texture.");
    const ctx = texture.context;
    for (let y = 0; y < SIZE; y++) {
      for (let x = 0; x < SIZE; x++) {
        const r = Math.hypot(x, y) / SIZE;
        const vein = Math.abs(
          Math.sin(x * 0.69 + Math.sin(y * 0.34) * 1.8) *
            Math.sin(y * 0.72 - x * 0.35),
        );
        if (r > 1 || vein < 0.4 + r * 0.48) continue;
        ctx.fillStyle = vein > 0.73 ? "#26242a" : "#ece3d3";
        ctx.globalAlpha = 1 - r * 0.81;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    texture.refresh();
    this.corners = Array.from({ length: 4 }, (_, i) =>
      scene.add
        .image(0, 0, this.key)
        .setOrigin(0)
        .setFlip(i % 2 !== 0, i >= 2)
        .setScrollFactor(0)
        .setDepth(RENDER_DEPTH.ambientGlow + 0.01)
        .setVisible(false),
    );
    this.camera.on(Phaser.Cameras.Scene2D.Events.PRE_RENDER, this.draw, this);
  }

  sync(strength: number): void {
    this.strength = strength;
  }

  private draw(): void {
    const cam = this.camera;
    const active = this.strength > 0.001;
    if (active) cam.getWorldPoint(cam.x, cam.y, this.origin);
    const left = this.origin.x - cam.scrollX;
    const top = this.origin.y - cam.scrollY;
    const width = cam.width / cam.zoomX;
    const height = cam.height / cam.zoomY;
    const w = Math.floor(width * 0.09);
    const h = Math.floor(height * 0.09);
    for (let i = 0; i < this.corners.length; i++) {
      const image = this.corners[i].setVisible(active);
      if (active)
        image
          .setPosition(
            left + (i % 2 ? width - w : 0),
            top + (i >= 2 ? height - h : 0),
          )
          .setDisplaySize(w, h)
          .setAlpha(this.strength * 0.82);
    }
  }

  destroy(): void {
    this.camera.off(Phaser.Cameras.Scene2D.Events.PRE_RENDER, this.draw, this);
    for (const image of this.corners) image.destroy();
    this.scene.textures.remove(this.key);
  }
}
