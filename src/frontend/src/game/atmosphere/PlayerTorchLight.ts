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
    // The nearby torch halo already cuts through the mask. Lift ambient in
    // dim areas where the world mask would otherwise also darken the body.
    const mask =
      night * nightTint.maxNightAlpha * (1 - nightMaskEraseAlpha(blockLight));
    const compensation = Math.max(0, mask - 0.15) * 0.65;
    const r = ambientChannel(COLD_AMBIENT >> 16, night, compensation);
    const g = ambientChannel((COLD_AMBIENT >> 8) & 255, night, compensation);
    const b = ambientChannel(COLD_AMBIENT & 255, night, compensation);
    const lights = this.scene.lights;
    const ambient = lights.ambientColor;
    if (ambient.r !== r / 255 || ambient.g !== g / 255 || ambient.b !== b / 255)
      lights.setAmbientColor((r << 16) | (g << 8) | b);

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
