import type { Systems } from "@/core";
import type Phaser from "phaser";
import { zoomFor } from "../config";
import { springDisplacement } from "../feedback/springTween";

const PULSE_MS = 160;

/** Transient lens motion, with the fitted zoom retained for gameplay queries. */
export class CameraZoomPulse {
  private active?: {
    base: number;
    applied: number;
    amount: number;
    age: number;
    immediate: boolean;
  };

  constructor(private readonly camera: Phaser.Cameras.Scene2D.Camera) {}

  get baseZoom(): number {
    const pulse = this.active;
    return pulse?.applied === this.camera.zoom ? pulse.base : this.camera.zoom;
  }

  trigger(amount: number, immediate: boolean): void {
    const base = this.baseZoom;
    if (immediate) this.camera.setZoom(base * (1 + amount));
    this.active = {
      base,
      applied: this.camera.zoom,
      amount,
      age: 0,
      immediate,
    };
  }

  update(dt: number): void {
    const pulse = this.active;
    if (!pulse) return;
    // A resize can fit a fresh base zoom during the pulse.
    pulse.base = this.baseZoom;
    pulse.age += dt;
    const t = Math.min(1, pulse.age / PULSE_MS);
    const strength = pulse.immediate
      ? springDisplacement(t)
      : Math.sin(Math.PI * t) ** 2;
    this.camera.setZoom(
      t === 1 ? pulse.base : pulse.base * (1 + strength * pulse.amount),
    );
    pulse.applied = this.camera.zoom;
    if (t === 1) this.active = undefined;
  }

  reset(): void {
    if (this.active) this.camera.setZoom(this.baseZoom);
    this.active = undefined;
  }
}

/**
 * Bounds the main camera to the world, picks an integer pixel zoom for the current window
 * and follows `target` when given. Returns a cleanup that removes the resize listener.
 */
export function configureCamera(
  scene: Phaser.Scene,
  sys: Systems,
  target?: Phaser.GameObjects.GameObject,
  fixedZoom?: number,
): () => void {
  const cam = scene.cameras.main;
  const { world } = sys;
  cam.setBounds(
    0,
    0,
    world.widthTiles * world.tileSize,
    world.heightTiles * world.tileSize,
  );
  cam.setRoundPixels(true);
  const fit = (): void => {
    const { width, height } = scene.scale;
    cam.setSize(width, height);
    if (fixedZoom !== undefined) {
      cam.setZoom(fixedZoom);
      return;
    }
    // Keep the entire arena from fitting on a wide display.
    const arenaZoom =
      world.textureKey === "world-ground-eternal"
        ? Math.ceil(Math.hypot(width, height) / (24 * world.tileSize))
        : 1;
    const ringZoom = target
      ? Math.ceil(
          Math.hypot(width, height) /
            (2 * sys.data.balance.survival.minSpawnRadius * world.tileSize),
        )
      : 1;
    cam.setZoom(Math.max(arenaZoom, ringZoom, zoomFor(width, height)));
  };
  fit();
  if (target) cam.startFollow(target, true, 0.2, 0.2);
  scene.scale.on("resize", fit);
  return () => {
    scene.scale.off("resize", fit);
    sys.spawnView = undefined;
  };
}
