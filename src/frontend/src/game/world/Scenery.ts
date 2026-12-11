import {
  type GameEvent,
  type RunState,
  type Systems,
  chemistryVisual,
  particleBudget,
  toVfxEvent,
} from "@/core";
import { EVT } from "@/core/events";
import { createRng } from "@/core/rng";
import { TILE } from "@/systems";
import { getWeatherDef } from "@/systems/survival/weatherSystem";
import type { LightGrid } from "@/systems/world/lightGrid";
import { syncRunLight } from "@/systems/world/runLight";
import { createEffects } from "@/vfx/particles";
import type Phaser from "phaser";
import { playSfx } from "../audio/sfx";
import { renderMetrics } from "../dev/renderMetrics";
import { installSnowGpuTimer } from "../dev/snowGpuTimer";
import { RENDER_DEPTH } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";
import type { createAdventureWildlife } from "./AdventureWildlife";
import { CampFires, type Effects } from "./CampFires";
import { NightOverlay } from "./NightOverlay";
import { SnowClockArt } from "./SnowClockArt";
import { TrailSnowView } from "./TrailSnowView";
import { WorldView } from "./WorldView";
import { drawChemistry } from "./chemistryArt";

/** vfx biome index for snow: drives the falling-flake ambience. -1 means no ambience. */
const SNOW_BIOME = 4;

export function prefersReducedMotion(): boolean {
  return (
    globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false
  );
}

/** The living backdrop shared by the title and game scenes: world art, fires, snow and night tint. */
export class Scenery {
  private deferTerrainFlush = false;
  readonly fx: Effects;
  private readonly chemistryArt: Phaser.GameObjects.Graphics;
  readonly overlay: NightOverlay;
  private readonly view: WorldView;
  private readonly fires: CampFires;
  private readonly snowClock: SnowClockArt | null;
  private readonly trailSnow: TrailSnowView | null;
  private wildlife?: ReturnType<typeof createAdventureWildlife>;
  private disposed = false;
  private snowing = true;

  constructor(
    scene: Phaser.Scene,
    private readonly sys: Systems,
    gen: TextureGenerator,
    state: RunState,
    showSnowClock = false,
  ) {
    this.chemistryArt = scene.add.graphics().setDepth(RENDER_DEPTH.terrain.ice);
    if (import.meta.env.DEV) {
      let start = 0;
      const renderer = scene.game.renderer;
      const pipelines =
        "pipelines" in renderer ? renderer.pipelines.pipelines.getArray() : [];
      const countBatch = (pipeline: Phaser.Renderer.WebGL.WebGLPipeline) => {
        renderMetrics.batches += pipeline.batch.length;
      };
      for (const pipeline of pipelines)
        pipeline.on("pipelinebeforeflush", countBatch);
      let uploads = renderMetrics.uploads;
      let masks = renderMetrics.masks;
      const begin = () => {
        renderMetrics.batches = 0;
        start = performance.now();
      };
      const end = () => {
        renderMetrics.frameUploads = renderMetrics.uploads - uploads;
        renderMetrics.frameMasks = renderMetrics.masks - masks;
        uploads = renderMetrics.uploads;
        masks = renderMetrics.masks;
        renderMetrics.cpuMs = performance.now() - start;
      };
      scene.game.events.on("prerender", begin).on("postrender", end);
      if (
        showSnowClock &&
        new URLSearchParams(window.location.search).get("snowGpu") === "1"
      )
        installSnowGpuTimer(scene);
      scene.events.once("shutdown", () => {
        for (const pipeline of pipelines)
          pipeline.off("pipelinebeforeflush", countBatch);
        scene.game.events.off("prerender", begin).off("postrender", end);
      });
    }
    const snowQa =
      import.meta.env.DEV && showSnowClock
        ? new URLSearchParams(window.location.search).get("snowQa")
        : null;
    const { world, data } = sys;
    const reduced = prefersReducedMotion();
    this.view = new WorldView(scene, sys);
    if (showSnowClock)
      void import("./AdventureWildlife")
        .then(({ createAdventureWildlife }) => {
          if (!this.disposed)
            this.wildlife = createAdventureWildlife(
              scene,
              world,
              data.balance,
              gen,
              reduced,
            );
        })
        .catch((error) =>
          console.error("Unable to load adventure wildlife", error),
        );
    // ambientAt is optional in the plain-JS adapter but missing from its inferred option type.
    const options = {
      maxParticles: particleBudget(data, reduced),
      reducedMotion: reduced,
      textureGenerator: gen,
      tileSize: data.tileSize,
      snowParallax: showSnowClock,
      ...(snowQa === "on" || snowQa === "off"
        ? {
            drawParallaxSnow: () =>
              scene.registry.get("snowQaDraw") ?? snowQa === "on",
            random: createRng(1011),
          }
        : {}),
      bodyDepth: RENDER_DEPTH.combatParticles,
      glowDepth: RENDER_DEPTH.combatGlow,
      lightStrength: (): number => 0, // NightOverlay and the atmosphere layer paint the authoritative grid.
      ambientAt: (tx: number, ty: number) => {
        if (!this.snowing) return -1;
        const tile = world.tiles[ty * world.widthTiles + tx];
        return tx >= 0 &&
          ty >= 0 &&
          tx < world.widthTiles &&
          (tile === TILE.snow || tile === TILE.path)
          ? SNOW_BIOME
          : -1;
      },
    } as Parameters<typeof createEffects>[1];
    this.fx = createEffects(scene, options);
    this.fires = new CampFires(this.fx, sys, state);
    const restored: GameEvent[] = [];
    state.elements.replay(restored);
    this.emit(restored);
    this.overlay = new NightOverlay(scene, scene.cameras.main);
    this.snowClock = showSnowClock
      ? new SnowClockArt(scene, world, data.balance.clock)
      : null;
    this.trailSnow = showSnowClock ? new TrailSnowView(scene, world) : null;
  }

  update(
    state: RunState,
    sec: number,
    darkness: number,
    light?: LightGrid,
  ): void {
    this.overlay.darkness = darkness;
    this.overlay.grid = light ?? syncRunLight(state, this.sys);
    this.view.sync(state);
    const marks = this.chemistryArt;
    marks.clear();
    const view = marks.scene.cameras.main.worldView;
    drawChemistry(state.elements, view, (color, x, y, w, h) =>
      marks
        .fillStyle(Number.parseInt(color.slice(1), 16), 0.88)
        .fillRect(x, y, w, h),
    );

    this.wildlife?.sync(state);
    this.snowClock?.sync(state.elapsedSec);
    if (this.trailSnow) {
      this.trailSnow.sync(state.trailSnow);
      this.snowing = (getWeatherDef(state.weather.weatherId).snowfall ?? 0) > 0;
    }
    this.fires.sync(state);
    this.fx.update(sec);
  }

  /** Forwards gather, hit and camp events to the vfx adapter. */
  emit(events: readonly GameEvent[]): void {
    let steam = 0;
    const played = new Set<string>();
    for (const event of events) {
      this.view.terrain.apply(event);
      const vfx = toVfxEvent(event);
      if (vfx?.type === "element.steam" && ++steam > 4) continue;
      if (vfx) this.fx.emit(vfx);
      const voice = chemistryVisual(event)?.sound;
      if (voice && !played.has(voice)) {
        played.add(voice);
        playSfx(voice);
      }
    }
    if (!this.deferTerrainFlush) this.view.terrain.flush();
  }

  holdTerrain(): void {
    this.deferTerrainFlush = true;
  }

  flushTerrain(): void {
    this.deferTerrainFlush = false;
    this.view.terrain.flush();
  }

  destroy(): void {
    this.disposed = true;
    this.chemistryArt.destroy();
    this.wildlife?.destroy();
    this.trailSnow?.destroy();
    this.snowClock?.destroy();
    this.view.destroy();
    this.overlay.destroy();
    this.fx.destroy();
  }
}
