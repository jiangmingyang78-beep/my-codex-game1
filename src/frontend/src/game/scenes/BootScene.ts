import { DUAL_OVERLAYS, type DualSurface } from "@/systems/world/dualGrid";
import { createTextureGenerator } from "@/vfx/proceduralTextures";
import Phaser from "phaser";
import { preloadShortSlash } from "../atmosphere/ShortSlashSprite";
import { REGISTRY, SCENE } from "../config";
import { breadcrumb } from "../diagnostics/report";
import {
  light2DEnabled,
  registerGameTextures,
} from "../textures/registerTextures";
import {
  type TerrainBaseSources,
  registerTerrainTextures,
} from "../textures/terrainTextures";

import { preloadMineRouteMarkers } from "../world/MineRouteMarkers";
import { preloadOldMillLamp } from "../world/OldMillLamp";
import { preloadWinterCottage } from "../world/WinterCottage";

const TERRAIN_FILES: Partial<
  Record<DualSurface, { diffuse: string; normal?: string }>
> = {
  snow: { diffuse: "snow.png" },
};
const SURFACES = ["snow", ...DUAL_OVERLAYS] as const;
const inputKey = (surface: DualSurface, kind: "diffuse" | "normal") =>
  `terrain-input:${surface}:${kind}`;

/** Prepares the reusable textures, then hands over to the title. */
export class BootScene extends Phaser.Scene {
  constructor() {
    super(SCENE.boot);
  }

  preload(): void {
    preloadWinterCottage(this);
    preloadOldMillLamp(this);
    preloadMineRouteMarkers(this);
    preloadShortSlash(this);
    const base = `${import.meta.env.BASE_URL}assets/tiles/`;
    const lit = light2DEnabled(this);
    for (const surface of SURFACES) {
      const files = TERRAIN_FILES[surface];
      if (!files) continue;
      this.load.image(inputKey(surface, "diffuse"), base + files.diffuse);
      if (lit && files.normal)
        this.load.image(inputKey(surface, "normal"), base + files.normal);
    }
  }

  private bakeTerrain(): void {
    const diffuse: TerrainBaseSources = {};
    const normal: TerrainBaseSources = {};
    const loadedKeys: string[] = [];
    for (const surface of SURFACES) {
      for (const [kind, sources] of [
        ["diffuse", diffuse],
        ["normal", normal],
      ] as const) {
        const key = inputKey(surface, kind);
        if (!this.textures.exists(key)) continue;
        const image = this.textures.get(key).getSourceImage();
        if (image instanceof HTMLImageElement) sources[surface] = image;
        loadedKeys.push(key);
      }
      if (!diffuse[surface]) delete normal[surface];
    }
    try {
      registerTerrainTextures(this, diffuse, normal);
    } finally {
      for (const key of loadedKeys) this.textures.remove(key);
    }
  }

  create(): void {
    breadcrumb(`Scene ${SCENE.boot}`);
    try {
      const gen = createTextureGenerator();
      registerGameTextures(this, gen);
      this.bakeTerrain();
      this.registry.set(REGISTRY.textureGenerator, gen);
    } catch (error) {
      // The title still starts; the game scene reports the failure if it needs the textures.
      console.error(error);
    }
    this.scene.start(SCENE.title);
  }
}
