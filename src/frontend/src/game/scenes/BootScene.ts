import { type RunState, createRun, getSystems } from "@/core";
import { prewarmAdventureShaders } from "@/features/ink/view/lighting/inkShaderWarmup";
import { DUAL_OVERLAYS, type DualSurface } from "@/systems/world/dualGrid";
import { createTextureGenerator } from "@/vfx/proceduralTextures";
import Phaser from "phaser";
import { preloadShortSlash } from "../atmosphere/ShortSlashSprite";
import { defaultGameBridge } from "../bridge/gameBridge";
import { REGISTRY, SCENE } from "../config";
import { breadcrumb } from "../diagnostics/report";
import { hasPendingRun, reportFailure } from "../session/activeRun";
import { prepareWorldTexture } from "../textures/prepareWorldTexture";
import {
  type TextureGenerator,
  light2DEnabled,
  registerGameTextures,
} from "../textures/registerTextures";
import {
  type TerrainBaseSources,
  registerTerrainTextures,
} from "../textures/terrainTextures";
import { uiStore } from "../ui/store";
import { refreshTitleInfo } from "../ui/titleInfo";
import { Scenery } from "../world/Scenery";
import {
  preloadMineRouteMarkers,
  preloadOldMillLamp,
  preloadWinterCottage,
} from "../world/WinterCottage";
import { configureCamera } from "../world/cameraRig";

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
    const title = () => this.scene.start(SCENE.title);
    prewarmAdventureShaders(this.game);
    try {
      const gen = createTextureGenerator();
      registerGameTextures(this, gen);
      this.bakeTerrain();
      this.registry.set(REGISTRY.textureGenerator, gen);
      const bake = prepareWorldTexture(this, getSystems().world);
      if (bake) {
        void bake.then(
          (ready) => {
            if (ready) title();
          },
          (error: unknown) => {
            console.error(error);
            title();
          },
        );
        return;
      }
    } catch (error) {
      // The title still starts; the game scene reports the failure if it needs the textures.
      console.error(error);
    }
    title();
  }
}

const TITLE_DARKNESS = 0.6;

/** Title backdrop: the camp at night; moves to GameScene once the UI starts a run. */
export class TitleScene extends Phaser.Scene {
  private scenery: Scenery | null = null;
  private run: RunState | null = null;
  private starting = false;

  constructor() {
    super(SCENE.title);
  }

  create(): void {
    breadcrumb(`Scene ${SCENE.title}`);
    defaultGameBridge.markTitleReady();
    this.starting = false;
    refreshTitleInfo();
    if (!hasPendingRun() && !uiStore.get().error) {
      uiStore.set({
        screen: "title",
        prompt: null,
        craft: null,
        result: null,
      });
    }
    if (hasPendingRun() || matchMedia("(pointer: coarse)").matches) return;
    const rules = getSystems();
    const run = createRun({ systems: rules });
    this.run = run;
    let unfit: (() => void) | null = null;
    try {
      const gen = this.registry.get(
        REGISTRY.textureGenerator,
      ) as TextureGenerator;
      this.scenery = new Scenery(this, rules, gen, run);
      unfit = configureCamera(this, rules);
      const { campfire } = rules.world;
      this.cameras.main.centerOn(campfire.x, campfire.y - 24);
    } catch (error) {
      console.error(error);
    }
    this.events.once("shutdown", () => {
      unfit?.();
      this.scenery?.destroy();
      this.scenery = null;
      this.run = null;
    });
  }

  update(_time: number, deltaMs: number): void {
    if (hasPendingRun() && !this.starting) {
      this.starting = true;
      try {
        this.scene.start(SCENE.game, { fromTitle: true });
      } catch (error) {
        console.error(error);
        reportFailure(
          "Playground is starting unsuccessfully. Please return the title and try again.",
          error,
        );
      }
      return;
    }
    if (this.run)
      this.scenery?.update(
        this.run,
        Math.min(deltaMs / 1000, 0.1),
        TITLE_DARKNESS,
      );
  }
}
