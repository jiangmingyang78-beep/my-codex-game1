import type { torchProfile } from "@/systems/world/torchStance";
import type Phaser from "phaser";
import { ATMOSPHERE_PRESETS } from "./atmospherePresets";
import { nightMaskEraseAlpha } from "./pixelLightMask";

const COLD_AMBIENT = 0x3b4963;
const TORCH_COLOR = 0xf59e3d;
const TORCH_RADIUS = 144;
const { nightTint, flicker } = ATMOSPHERE_PRESETS;
const ambientChannel = (cold: number, night: number, mask: number): number =>
  Math.min(255, Math.round((255 + (cold - 255) * night) / (1 - mask)));

/** Phaser surface lighting, driven by the held torch and the existing night mask. */
export class PlayerTorchLight {
  private readonly light: Phaser.GameObjects.Light;
  private readonly ambientTarget = {
    night: -1,
    block: -1,
    red: 0,
    green: 0,
    blue: 0,
    rgb: 0,
  };

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly reducedMotion: boolean,
  ) {
    this.light = scene.lights
      .enable()
      .addLight(0, 0, TORCH_RADIUS, TORCH_COLOR, 0);
  }

  sync(
    origin: { x: number; y: number },
    fuel: number,
    darkness: number,
    blockLight: number,
    timeSec: number,
    profile: ReturnType<typeof torchProfile>,
  ): void {
    const night = Math.min(1, darkness / 0.8);
    const target = this.ambientTarget;
    if (target.night !== night || target.block !== blockLight) {
      // Lift ambient where the night mask would otherwise darken the hero.
      const mask =
        night * nightTint.maxNightAlpha * (1 - nightMaskEraseAlpha(blockLight));
      const compensation = Math.max(0, mask - 0.15) * 0.65;
      const r = ambientChannel(COLD_AMBIENT >> 16, night, compensation);
      const g = ambientChannel((COLD_AMBIENT >> 8) & 255, night, compensation);
      const b = ambientChannel(COLD_AMBIENT & 255, night, compensation);
      target.night = night;
      target.block = blockLight;
      target.red = r / 255;
      target.green = g / 255;
      target.blue = b / 255;
      target.rgb = (r << 16) | (g << 8) | b;
    }
    const lights = this.scene.lights;
    const ambient = lights.ambientColor;
    if (
      ambient.r !== target.red ||
      ambient.g !== target.green ||
      ambient.b !== target.blue
    )
      lights.setAmbientColor(target.rgb);

    const pulse = this.reducedMotion ? 0 : Math.sin(timeSec * flicker.speedA);
    const light = this.light;
    const radius = TORCH_RADIUS * profile.radius + 4 * pulse;
    const intensity =
      Math.sqrt(fuel) *
      profile.warmth *
      (0.13 + 1.02 * night) *
      (1 + 0.06 * pulse);
    if (light.x !== origin.x || light.y !== origin.y)
      light.setPosition(origin.x, origin.y);
    if (light.radius !== radius) light.setRadius(radius);
    if (light.intensity !== intensity) light.setIntensity(intensity);
  }

  destroy(): void {
    this.scene.lights.removeLight(this.light);
  }
}
