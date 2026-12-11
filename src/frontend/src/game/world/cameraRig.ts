import type { Systems } from "@/core";
import type Phaser from "phaser";
import { zoomFor } from "../config";
import { springDisplacement } from "../feedback/springTween";

const PULSE_MS = 160;
const minimumZoom = new WeakMap<Phaser.Cameras.Scene2D.Camera, number>();

/** Transient lens motion, with the fitted zoom retained for gameplay queries. */
export class CameraZoomPulse {
  private fitted = 1;
  private applied = Number.NaN;
  private inkScale = 1;
  private inkTarget = 1;
  private breath = 0;
  private appliedBreath = 0;
  private amount = 0;
  private age = PULSE_MS;
  private immediate = false;

  constructor(private readonly camera: Phaser.Cameras.Scene2D.Camera) {}

  get baseZoom(): number {
    return this.camera.zoom === this.applied ? this.fitted : this.camera.zoom;
  }

  setInkStageFour(active: boolean): void {
    this.inkTarget = active ? 1.04 : 1;
  }

  setBreath(amount: number): void {
    this.breath = amount;
  }

  trigger(amount: number, immediate: boolean): void {
    this.amount = amount;
    this.immediate = immediate;
    this.age = 0;
    if (immediate) this.apply(1);
  }

  private apply(strength: number): void {
    this.fitted = this.baseZoom;
    this.appliedBreath = this.breath;
    this.applied = Math.max(
      minimumZoom.get(this.camera) ?? 0,
      this.fitted * this.inkScale * (1 + this.breath + strength * this.amount),
    );
    this.camera.setZoom(this.applied);
  }

  update(dt: number): void {
    if (
      this.age === PULSE_MS &&
      this.inkScale === this.inkTarget &&
      this.breath === this.appliedBreath &&
      (this.inkScale === 1 || this.applied === this.camera.zoom)
    )
      return;
    this.inkScale +=
      (this.inkTarget - this.inkScale) * (1 - Math.exp(-dt / 180));
    if (Math.abs(this.inkTarget - this.inkScale) < 0.00001)
      this.inkScale = this.inkTarget;
    this.age = Math.min(PULSE_MS, this.age + dt);
    const t = this.age / PULSE_MS;
    this.apply(
      t === 1
        ? 0
        : this.immediate
          ? springDisplacement(t)
          : Math.sin(Math.PI * t) ** 2,
    );
  }

  reset(): void {
    this.camera.setZoom(this.baseZoom);
    this.applied = Number.NaN;
    this.age = PULSE_MS;
    this.inkScale = this.inkTarget = 1;
    this.breath = this.appliedBreath = 0;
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
    const boundsZoom = Math.max(
      width / (world.widthTiles * world.tileSize),
      height / (world.heightTiles * world.tileSize),
    );
    minimumZoom.set(cam, boundsZoom);
    if (fixedZoom !== undefined) {
      cam.setZoom(Math.max(boundsZoom, fixedZoom));
      return;
    }
    // Keep the entire arena from fitting on a wide display.
    const arena = world.textureKey === "world-ground-eternal";
    const diagonal = arena || target ? Math.hypot(width, height) : 0;
    const arenaZoom = arena ? Math.ceil(diagonal / (24 * world.tileSize)) : 1;
    const ringZoom = target
      ? Math.ceil(
          diagonal /
            (2 * sys.data.balance.survival.minSpawnRadius * world.tileSize),
        )
      : 1;
    cam.setZoom(
      Math.max(boundsZoom, arenaZoom, ringZoom, zoomFor(width, height)),
    );
  };
  fit();
  if (target) cam.startFollow(target, true, 0.2, 0.2);
  scene.scale.on("resize", fit);
  return () => {
    scene.scale.off("resize", fit);
    minimumZoom.delete(cam);
    sys.spawnView = undefined;
  };
}
