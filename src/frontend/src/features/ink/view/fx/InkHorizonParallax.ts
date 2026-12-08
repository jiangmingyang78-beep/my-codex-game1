import type { World } from "@/systems/world/worldTypes";
import Phaser from "phaser";
import { RENDER_DEPTH } from "../../../../game/renderDepth";
import { CRANE_FRAMES, bakeInkCranes, bakeInkRidge } from "./inkHorizonArt";

const PARALLAX = [0.08, 0.16, 0.28] as const;
const DEPTH = RENDER_DEPTH.snowAccents - 0.04;
const BIRD_PERIOD = 26;
const FLIGHT = 6.8;

type Ridge = {
  key: string;
  first: Phaser.GameObjects.Image;
  next: Phaser.GameObjects.Image;
};

export class InkHorizonParallax {
  private readonly camera: Phaser.Cameras.Scene2D.Camera;
  private readonly origin = new Phaser.Math.Vector2();
  private readonly layers: Ridge[];
  private readonly birds: Phaser.GameObjects.Image[] = [];
  private readonly birdKey: string;
  private readonly worldWidth: number;
  private readonly worldHeight: number;
  private clock: number;
  private ink = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly world: World,
    seed: number,
    private readonly reducedMotion: boolean,
  ) {
    this.camera = scene.cameras.main;
    this.worldWidth = world.widthTiles * world.tileSize;
    this.worldHeight = world.heightTiles * world.tileSize;
    this.clock = (seed >>> 0) % 9;
    const prefix = `ink-horizon:${scene.sys.settings.key}`;
    this.layers = PARALLAX.map((_, i) => {
      const key = `${prefix}:${i}`;
      bakeInkRidge(scene, key, i, seed);
      const image = () =>
        scene.add
          .image(0, 0, key)
          .setOrigin(0)
          .setScrollFactor(0)
          .setDepth(DEPTH + i * 0.002)
          .setVisible(false);
      return { key, first: image(), next: image() };
    });
    this.birdKey = `${prefix}:crane`;
    if (!reducedMotion) {
      bakeInkCranes(scene, this.birdKey);
      for (let i = 0; i < 4; i++)
        this.birds.push(
          scene.add
            .image(0, 0, this.birdKey, CRANE_FRAMES[0])
            .setScrollFactor(0)
            .setDepth(DEPTH + 0.008)
            .setVisible(false),
        );
    }
    this.camera.on(Phaser.Cameras.Scene2D.Events.PRE_RENDER, this.draw, this);
  }

  sync(ink: boolean, dt: number): void {
    this.ink = ink;
    this.clock += dt;
  }

  private draw(): void {
    const cam = this.camera;
    const view = cam.worldView;
    const d = Math.min(
      view.left,
      view.top,
      this.worldWidth - view.right,
      this.worldHeight - view.bottom,
    );
    const worldEdge =
      1 - Phaser.Math.Clamp(d / (this.world.tileSize * 3), 0, 1);
    const edgeAbyss =
      this.world.getTileMeta?.(
        Math.floor(view.centerX / this.world.tileSize),
        Math.floor(view.top / this.world.tileSize),
      )?.material === "cliff";
    const opacity = this.ink
      ? 0.82
      : Math.max(worldEdge, Number(edgeAbyss)) * 0.62;
    const visible = opacity > 0.01;
    if (visible) cam.getWorldPoint(cam.x, cam.y, this.origin);
    const left = Math.floor(this.origin.x - cam.scrollX);
    const top = Math.floor(this.origin.y - cam.scrollY);
    const tile = Math.max(512, view.width);
    const band = Math.ceil(view.height * 0.36);
    for (let i = 0; i < this.layers.length; i++) {
      const { first, next } = this.layers[i];
      first.setVisible(visible);
      next.setVisible(visible);
      if (!visible) continue;
      // Two copies of each baked sheet. Updating transforms does not repaint Canvas textures.
      const pan = this.reducedMotion
        ? 0
        : Math.floor(cam.scrollX * PARALLAX[i]);
      const x = left - Phaser.Math.Wrap(pan, 0, tile);
      first.setPosition(x, top).setDisplaySize(tile, band).setAlpha(opacity);
      next
        .setPosition(x + tile, top)
        .setDisplaySize(tile, band)
        .setAlpha(opacity);
    }

    const cycle = Math.floor(this.clock / BIRD_PERIOD);
    const age = this.clock - cycle * BIRD_PERIOD - 7;
    const count = 2 + (cycle % 3);
    for (let i = 0; i < this.birds.length; i++) {
      const bird = this.birds[i];
      const progress = (age - i * 0.27) / FLIGHT;
      const flying = visible && i < count && progress >= 0 && progress < 1;
      bird.setVisible(flying);
      if (!flying) continue;
      const x = (view.width + 24) * progress - 12;
      const y = band * 0.31 + i * 3.7 - Math.sin(progress * Math.PI) * 8;
      const wing = CRANE_FRAMES[Math.floor(age * 6 + i) & 1];
      if (bird.frame.name !== wing) bird.setFrame(wing);
      bird
        .setPosition(left + Math.round(x), top + Math.round(y))
        .setAlpha(opacity * Math.min(0.8, progress * 8, (1 - progress) * 8));
    }
  }

  destroy(): void {
    this.camera.off(Phaser.Cameras.Scene2D.Events.PRE_RENDER, this.draw, this);
    for (const { first, next, key } of this.layers) {
      first.destroy();
      next.destroy();
      this.scene.textures.remove(key);
    }
    if (!this.birds.length) return;
    for (const bird of this.birds) bird.destroy();
    this.scene.textures.remove(this.birdKey);
  }
}
