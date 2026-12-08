import type { RunState, Systems } from "@/core/types";
import { getInkState } from "@/systems/ink/inkPolarity";
import {
  INK_RADIANCE_GRID_SIZE,
  type InkRadianceGridBounds,
  computeRadianceGridSignature,
  packInkRadianceGrid,
} from "@/systems/ink/inkRadianceGrid";
import type Phaser from "phaser";
import { InkFluidField } from "../../render/lighting/InkFluidField";
import { InkRadiancePass } from "../../render/lighting/InkRadiancePass";
import type { InkWorldPostFX } from "../../render/lighting/InkWorldPostFX";
import { installSnowGpuTimer, readGpuFrameMs } from "../dev/snowGpuTimer";
import type { InkOverlay } from "./inkOverlay";

type CamMatrix = Phaser.Cameras.Scene2D.Camera & {
  matrix: Phaser.GameObjects.Components.TransformMatrix;
};

/** Bridges gameplay impulses, camera scroll, GPU timer budget & InkFluidField. */
export class InkFluidBridge {
  readonly fluid: InkFluidField;
  readonly radiance: InkRadiancePass;
  private readonly cam: CamMatrix;
  private readonly gridBuf = new Uint8Array(
    INK_RADIANCE_GRID_SIZE * INK_RADIANCE_GRID_SIZE * 4,
  );
  private readonly bounds: InkRadianceGridBounds = {
    originX: 0,
    originY: 0,
    worldW: 1,
    worldH: 1,
    centerTx: 0,
    centerTy: 0,
    signature: "",
  };
  private lastScrollX = Number.NaN;
  private lastScrollY = 0;
  private immediateRadiance = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly overlay: InkOverlay,
    highQuality: boolean,
    reducedMotion: boolean,
  ) {
    this.cam = scene.cameras.main as CamMatrix;
    installSnowGpuTimer(scene);
    this.fluid = new InkFluidField(highQuality, reducedMotion);
    this.radiance = new InkRadiancePass(highQuality, reducedMotion);
  }

  private readonly splatRift = (wx: number, wy: number, sign: number): void =>
    this.splatWorld(wx, wy, 0.055, 0, 0, sign * 0.55, -0.18, 0.14, 0.24);

  private splatWorld(
    wx: number,
    wy: number,
    r: number,
    fx: number,
    fy: number,
    swirl: number,
    radial: number,
    inkDye: number,
    vermDye: number,
  ): void {
    const cam = this.cam;
    const zx = cam.zoomX || 1;
    const zy = cam.zoomY || 1;
    const tx = cam.matrix.e - cam.scrollX * zx;
    const ty = cam.matrix.f - cam.scrollY * zy;
    const u =
      (wx * zx + (cam.renderRoundPixels ? Math.round(tx) : tx)) /
      Math.max(cam.width, 1);
    const v =
      1 -
      (wy * zy + (cam.renderRoundPixels ? Math.round(ty) : ty)) /
        Math.max(cam.height, 1);
    this.fluid.queueSplat(u, v, r, fx, fy, swirl, radial, inkDye, vermDye);
  }

  burstStage(wx: number, wy: number): void {
    this.splatWorld(wx, wy, 0.14, 0, 0, 0.75, 0.95, -0.55, 0.18);
  }

  burstReshape(wx: number, wy: number): void {
    this.bounds.signature = "";
    this.immediateRadiance = true;
    this.splatWorld(wx, wy, 0.2, 0, 0, 1.15, 1.35, -0.85, 0.45);
  }

  burstRift(wx: number, wy: number): void {
    this.bounds.signature = "";
    this.splatWorld(wx, wy, 0.15, 0, 0, 1.25, 0.45, -0.35, 0.9);
  }

  markRadianceDirty(): void {
    this.bounds.signature = "";
  }

  updateQuality(fps: number): void {
    const gpuMs = readGpuFrameMs(this.scene);
    this.fluid.updateQuality(gpuMs, fps);
    this.radiance.updateQuality(gpuMs, fps);
  }

  reset(postFx?: InkWorldPostFX | null): void {
    postFx?.setFluidField(null);
    postFx?.setRadiancePass(null);
    this.lastScrollX = Number.NaN;
  }

  syncActive(
    postFx: InkWorldPostFX,
    state: RunState,
    sys: Systems,
    heroX: number,
    heroY: number,
    speed: number,
    dash: boolean,
    sec: number,
  ): void {
    const u = postFx.inputs;
    postFx.setFluidField(this.fluid);
    postFx.setRadiancePass(this.radiance);
    const cam = this.cam;
    const sdx = Number.isFinite(this.lastScrollX)
      ? ((cam.scrollX - this.lastScrollX) * (cam.zoomX || 1)) /
        Math.max(cam.width, 1)
      : 0;
    const sdy = Number.isFinite(this.lastScrollX)
      ? -((cam.scrollY - this.lastScrollY) * (cam.zoomY || 1)) /
        Math.max(cam.height, 1)
      : 0;
    this.lastScrollX = cam.scrollX;
    this.lastScrollY = cam.scrollY;
    this.fluid.setFrameParams(sec, sdx, sdy);

    if (u.stage >= 2 && sec > 0) {
      if (speed > 10 || dash) {
        const amp = dash ? 0.95 : Math.min(0.65, speed / 150);
        this.splatWorld(
          heroX,
          heroY,
          dash ? 0.095 : 0.065,
          u.heroVelX * amp,
          -u.heroVelY * amp,
          dash ? 0.35 : 0.14,
          dash ? 0.55 : 0.22,
          dash ? -0.35 : -0.15,
          0,
        );
      }
      if (u.stage === 4) this.overlay.forEachRift(this.splatRift);
    }

    u.fluidStrength =
      sec > 0 && u.timeSec > 0 && u.stage >= 2 ? (u.stage === 4 ? 1 : 0.65) : 0;
    u.fluidCurlFallback = this.fluid.mode === "curlFallback";

    const radActive =
      sec > 0 && u.timeSec > 0 && u.stage >= 2 && !this.radiance.disabled;
    const ink = getInkState(state);
    this.radiance.setPolarityInvert(ink.inverted);
    if (radActive) {
      const tx = Math.floor(heroX / sys.world.tileSize);
      const ty = Math.floor(heroY / sys.world.tileSize);
      const sig = computeRadianceGridSignature(state, sys, tx, ty);
      if (sig !== this.bounds.signature) {
        this.bounds.signature = sig;
        packInkRadianceGrid(state, sys, this.gridBuf, this.bounds);
        this.radiance.uploadGrid(
          this.gridBuf,
          ink.inverted,
          this.immediateRadiance,
        );
        this.immediateRadiance = false;
      }
      u.radOriginX = this.bounds.originX;
      u.radOriginY = this.bounds.originY;
      u.radWorldW = this.bounds.worldW;
      u.radWorldH = this.bounds.worldH;
      u.radPxScale = 16 * sys.world.tileSize;
    }
    u.polarityInvert = ink.inverted;
    u.radianceStrength = radActive
      ? u.stage === 4
        ? 1
        : u.stage === 3
          ? 0.65
          : 0.35
      : 0;
  }

  destroy(postFx: InkWorldPostFX | null): void {
    postFx?.setFluidField(null);
    postFx?.setRadiancePass(null);
    const r = this.scene.game.renderer;
    const gl = "gl" in r ? r.gl : undefined;
    this.fluid.destroy(gl);
    this.radiance.destroy(gl);
  }
}
