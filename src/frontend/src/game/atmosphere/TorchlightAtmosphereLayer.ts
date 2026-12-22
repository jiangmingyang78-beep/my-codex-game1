import { directorDirective } from "@/core/tensionDirector";
import type { RunState, Systems } from "@/core/types";
import { featureVisual } from "@/game/features/viewFeatureRegistry";
import { VISUAL } from "@/game/features/visualAttributes";
import type { LightGrid } from "@/systems/world/lightGrid";
import { heldTorchRadius, syncRunLight } from "@/systems/world/runLight";
import { darknessAt } from "@/systems/world/runLight";
import { torchProfile } from "@/systems/world/torchStance";
import Phaser from "phaser";
import { drawSpawnDebug, spawnDebug } from "../dev/spawnDebug";
import { RENDER_DEPTH } from "../renderDepth";
import { peakUrgency } from "./DirectorAtmosphere";
import { TorchEmbers } from "./TorchEmbers";
import { TorchRims } from "./TorchRims";
import { ATMOSPHERE_PRESETS, type FlamePalette } from "./atmospherePresets";

interface TorchlightOptions {
  reducedMotion?: boolean;
  haloDepth?: number;
  emberDepth?: number;
}

const { director, flicker, vignette } = ATMOSPHERE_PRESETS;
const TORCH_BLEND_RATE = 12;
// LightGrid's integral levels share these strengths across halo redraws.
const haloStrengths = Array.from(
  { length: 16 },
  (_, level) => 0.035 + (0.12 * level) / 15,
);
const clamp01 = (value: number): number => Math.max(0, Math.min(1, value));

export class TorchlightAtmosphereLayer {
  private readonly camera: Phaser.Cameras.Scene2D.Camera;
  private readonly halo: Phaser.GameObjects.Graphics;
  private readonly edge: Phaser.GameObjects.Graphics;
  private readonly reducedMotion: boolean;
  private readonly viewOrigin = new Phaser.Math.Vector2();
  private readonly embers: TorchEmbers;
  private readonly rims: TorchRims;
  private palette = { ...ATMOSPHERE_PRESETS.flamePalette };
  private haloX = Number.NaN;
  private haloY = Number.NaN;
  private haloWidth = 0;
  private haloHeight = 0;
  private haloRevision = -1;
  private haloGrid?: LightGrid;
  private radius = 0;
  private warmth = 1;
  private haloWarmth = 1;
  private haloColor = -1;
  private wasDebug = false;
  private edgeWidth = 0;
  private edgeHeight = 0;
  private runId: string | null = null;
  private edgeAlpha = 0;
  private edgePressure = 0;
  private bandSize = 0;
  private destroyed = false;

  constructor(
    private readonly scene: Phaser.Scene,
    options?: TorchlightOptions,
  ) {
    this.camera = scene.cameras.main;
    this.reducedMotion = options?.reducedMotion ?? false;
    this.halo = scene.add
      .graphics()
      .setDepth(options?.haloDepth ?? RENDER_DEPTH.torchHalo);
    this.rims = new TorchRims(
      scene.add.graphics().setDepth(RENDER_DEPTH.footprints - 0.05),
    );
    this.embers = new TorchEmbers(
      scene.add
        .graphics()
        .setDepth(options?.emberDepth ?? RENDER_DEPTH.torchEmbers),
      this.reducedMotion,
    );
    this.edge = scene.add
      .graphics()
      .setDepth(vignette.depth)
      .setScrollFactor(0)
      .setVisible(false);
    this.camera.on(
      Phaser.Cameras.Scene2D.Events.PRE_RENDER,
      this.renderOverlays,
      this,
    );
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    scene.events.once(Phaser.Scenes.Events.DESTROY, this.destroy, this);
  }

  get visibleRadius(): number {
    return this.radius;
  }

  setFlamePalette(palette: FlamePalette): void {
    this.palette = { ...palette };
  }

  sync(
    state: RunState,
    sys: Systems,
    dtSec: number,
    timeSec: number,
  ): LightGrid | undefined {
    if (this.destroyed) return;
    const { hero } = state;
    const maxLight = sys.data.balance.stats.light.max;
    const light = maxLight > 0 ? clamp01(hero.light / maxLight) : 0;
    const dt = Math.max(0, dtSec);
    const smoothing = 1 - Math.exp(-8 * dt);
    const targetRadius = heldTorchRadius(state, sys);
    const targetWarmth = torchProfile(state).warmth;
    if (this.runId !== state.runId) {
      this.runId = state.runId;
      this.haloRevision = -1;
      this.edgeAlpha = 0;
      this.radius = targetRadius;
      this.warmth = targetWarmth;
      this.embers.reset();
    }
    const blend = 1 - Math.exp(-TORCH_BLEND_RATE * dt);
    this.radius += (targetRadius - this.radius) * blend;
    this.warmth += (targetWarmth - this.warmth) * blend;
    const cold = hero.inFire
      ? 0
      : clamp01(1 - light / flicker.lowLightThreshold);
    const pressure = peakUrgency(directorDirective(state));
    this.edgePressure += (pressure - this.edgePressure) * smoothing;
    const edgeTarget = Math.min(
      1,
      cold * vignette.maxAlpha + this.edgePressure * director.vignetteBoost,
    );
    this.edgeAlpha += (edgeTarget - this.edgeAlpha) * smoothing;
    const edgeVisible = this.edgeAlpha > 0.001;
    if (this.edge.visible !== edgeVisible) this.edge.setVisible(edgeVisible);
    if (this.edge.alpha !== this.edgeAlpha) this.edge.setAlpha(this.edgeAlpha);

    const pulse = this.reducedMotion ? 1 : 0.96 + 0.04 * Math.sin(timeSec * 7);
    const dark = clamp01(
      darknessAt(state.elapsedSec, sys.data.balance.clock) / 0.8,
    );
    this.halo.setAlpha(
      pulse * (0.2 + 0.8 * dark) * featureVisual(state, VISUAL.halo, 1),
    );
    const radius = Math.round(
      Math.abs(targetRadius - this.radius) < 0.5 ? targetRadius : this.radius,
    );
    const warmth = Math.round(this.warmth * 24) / 24;
    const grid = syncRunLight(state, sys, radius);
    const view = this.camera.worldView;
    const tile = grid.tileSize;
    const x = Math.floor(view.x / tile) * tile;
    const y = Math.floor(view.y / tile) * tile;
    const width = Math.ceil(view.width / tile) * tile + tile;
    const height = Math.ceil(view.height / tile) * tile + tile;
    const revision = grid.viewRevision(x, y, width, height);
    const torchX = Math.floor(hero.x / tile);
    const torchY = Math.floor(hero.y / tile);
    this.rims.sync(
      sys.world,
      grid,
      torchX,
      torchY,
      light > 0 ? Math.min(radius, Math.floor(targetRadius)) : 0,
      this.palette.mid,
    );
    const warmthChangesHalo = warmth !== 1 || this.haloWarmth !== 1;
    if (
      x !== this.haloX ||
      y !== this.haloY ||
      width !== this.haloWidth ||
      height !== this.haloHeight ||
      this.haloRevision !== revision ||
      this.haloGrid !== grid ||
      this.haloWarmth !== warmth ||
      this.haloColor !== this.palette.ember ||
      spawnDebug.enabled ||
      this.wasDebug
    ) {
      this.haloX = x;
      this.haloY = y;
      this.haloWidth = width;
      this.haloHeight = height;
      this.haloRevision = revision;
      this.haloGrid = grid;
      this.haloWarmth = warmth;
      this.haloColor = this.palette.ember;
      this.wasDebug = spawnDebug.enabled;
      this.halo.clear();
      let lastAlpha = Number.NaN;
      const torchReach = Math.ceil(radius / tile);
      grid.forEachLitTile({ x, y, width, height }, (x, y, level) => {
        if (level <= 2) return;
        const tx = x / tile;
        const ty = y / tile;
        const warmthMult =
          warmthChangesHalo &&
          Math.abs(tx - torchX) <= torchReach &&
          Math.abs(ty - torchY) <= torchReach &&
          Math.hypot(tx - torchX, ty - torchY) * tile <= radius &&
          grid.sourceVisible("held-torch", tx, ty)
            ? warmth
            : 1;
        const alpha =
          (haloStrengths[level] ?? 0.035 + (0.12 * level) / 15) * warmthMult;
        if (alpha !== lastAlpha) {
          this.halo.fillStyle(this.palette.ember, alpha);
          lastAlpha = alpha;
        }
        this.halo.fillRect(x, y, grid.tileSize, grid.tileSize);
      });
      if (import.meta.env.DEV) drawSpawnDebug(state, sys, grid, this.halo);
    }

    this.embers.sync(state, sys, dt, this.palette);
    return grid;
  }

  private renderOverlays(): void {
    if (!this.edge.visible) return;
    const camera = this.camera;
    const width = Math.ceil(camera.width / camera.zoomX);
    const height = Math.ceil(camera.height / camera.zoomY);
    camera.getWorldPoint(camera.x, camera.y, this.viewOrigin);
    const x = this.viewOrigin.x - camera.scrollX;
    const y = this.viewOrigin.y - camera.scrollY;
    if (x !== this.edge.x || y !== this.edge.y) this.edge.setPosition(x, y);

    const band = Math.max(
      1,
      Math.floor(
        (Math.min(width, height) *
          (1 + director.vignetteInset * this.edgePressure)) /
          28,
      ),
    );
    if (
      width === this.edgeWidth &&
      height === this.edgeHeight &&
      band === this.bandSize
    )
      return;
    this.bandSize = band;
    this.edgeWidth = width;
    this.edgeHeight = height;
    this.edge.clear();
    for (let i = 0; i < 5; i++) {
      const inset = i * band;
      const w = width - 2 * inset;
      const h = height - 2 * inset;
      if (w <= 2 * band || h <= 2 * band) break;
      this.edge
        .fillStyle(vignette.lowLightColor, (1 - i / 5) ** 2)
        .fillRect(inset, inset, w, band)
        .fillRect(inset, inset + h - band, w, band)
        .fillRect(inset, inset + band, band, h - 2 * band)
        .fillRect(inset + w - band, inset + band, band, h - 2 * band);
    }
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    this.scene.events.off(Phaser.Scenes.Events.DESTROY, this.destroy, this);
    this.camera.off(
      Phaser.Cameras.Scene2D.Events.PRE_RENDER,
      this.renderOverlays,
      this,
    );
    this.halo.destroy();
    this.rims.destroy();
    this.embers.destroy();
    this.edge.destroy();
  }
}
