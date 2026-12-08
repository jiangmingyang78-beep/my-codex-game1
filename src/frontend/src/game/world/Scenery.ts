import {
  type GameEvent,
  type RunState,
  type Systems,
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
import { renderMetrics } from "../dev/renderMetrics";
import { installSnowGpuTimer } from "../dev/snowGpuTimer";
import { RENDER_DEPTH } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";
import { CampFires, type Effects } from "./CampFires";
import { createMarshglassSnail } from "./MarshglassSnailView";
import { NightOverlay } from "./NightOverlay";
import { SnowClockArt } from "./SnowClockArt";
import { createSootstripeShrewView } from "./SootstripeShrewView";
import { TrailSnowView } from "./TrailSnowView";
import { createEmbertailMidge } from "./WinterRelayMidgeView";
import { WorldView } from "./WorldView";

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
  private readonly sootstripeShrew: ReturnType<
    typeof createSootstripeShrewView
  >;
  readonly fx: Effects;
  readonly overlay: NightOverlay;
  private readonly view: WorldView;
  private readonly fires: CampFires;
  private readonly midge: ReturnType<typeof createEmbertailMidge>;
  private readonly snowClock: SnowClockArt | null;
  private readonly trailSnow: TrailSnowView | null;
  private readonly marshglassSnail: ReturnType<typeof createMarshglassSnail>;
  private snowing = true;

  constructor(
    scene: Phaser.Scene,
    private readonly sys: Systems,
    gen: TextureGenerator,
    state: RunState,
    showSnowClock = false,
  ) {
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
    this.view = new WorldView(scene, sys, gen);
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
    this.sootstripeShrew = showSnowClock
      ? createSootstripeShrewView(scene, world, gen, reduced)
      : null;
    this.fx = createEffects(scene, options);
    this.fires = new CampFires(this.fx, sys, state);
    const restored: GameEvent[] = [];
    this.midge = showSnowClock
      ? createEmbertailMidge(scene, world, gen, reduced)
      : null;
    state.elements.replay(restored);
    this.emit(restored);
    this.overlay = new NightOverlay(scene, scene.cameras.main);
    this.snowClock = showSnowClock
      ? new SnowClockArt(scene, world, data.balance.clock)
      : null;
    this.trailSnow = showSnowClock ? new TrailSnowView(scene, world) : null;
    this.marshglassSnail = showSnowClock
      ? createMarshglassSnail(scene, world, gen, reduced)
      : null;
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
    this.snowClock?.sync(state.elapsedSec);
    this.marshglassSnail?.sync(state);
    if (this.trailSnow) {
      this.sootstripeShrew?.sync(state);
      this.trailSnow.sync(state.trailSnow);
      this.snowing = (getWeatherDef(state.weather.weatherId).snowfall ?? 0) > 0;
    }
    this.midge?.sync(state);
    this.fires.sync(state);
    this.fx.update(sec);
  }

  /** Forwards gather, hit and camp events to the vfx adapter. */
  emit(events: readonly GameEvent[]): void {
    let steam = 0;
    for (const event of events) {
      if (event.type === EVT.inkWorldReshaped) this.deferTerrainFlush = true;
      this.view.terrain.apply(event);
      const vfx = toVfxEvent(event);
      if (vfx?.type === "element.steam" && ++steam > 4) continue;
      if (vfx) this.fx.emit(vfx);
    }
    if (!this.deferTerrainFlush) this.view.terrain.flush();
  }

  flushTerrain(): void {
    this.deferTerrainFlush = false;
    this.view.terrain.flush();
  }

  destroy(): void {
    this.marshglassSnail?.destroy();
    this.trailSnow?.destroy();
    this.snowClock?.destroy();
    this.view.destroy();
    this.overlay.destroy();
    this.midge?.destroy();
    this.fx.destroy();
    this.sootstripeShrew?.destroy();
  }
}
