import type { RunState, Systems } from "@/core/types";
import { INK_LIMITS } from "@/features/ink/sim/inkAbilityConfig";
import { getInkState } from "@/features/ink/sim/inkPolarity";
import {
  INK_RADIANCE_GRID_SIZE,
  type InkRadianceGridBounds,
  computeRadianceGridSignature,
  packInkRadianceGrid,
} from "@/features/ink/sim/inkRadianceGrid";
import { heroMaxHp } from "@/systems/itemEffects";
import type Phaser from "phaser";
import {
  InkMiracleQuality,
  installSnowGpuTimer,
  readGpuFrameMs,
} from "../../../../game/dev/snowGpuTimer";
import { InkBacklashField } from "../lighting/InkBacklashField";
import { InkFluidField } from "../lighting/InkFluidField";
import { InkRadiancePass } from "../lighting/InkRadiancePass";
import type { InkWorldPostFX } from "../lighting/InkWorldPostFX";
import { inkBacklashStrength } from "../lighting/inkBacklashModel";
import { InkBacklashCorners } from "./InkBacklashCorners";
import type { InkOverlay } from "./inkOverlay";

type CamMatrix = Phaser.Cameras.Scene2D.Camera & {
  matrix: Phaser.GameObjects.Components.TransformMatrix;
};

export class InkFluidBridge {
  readonly fluid: InkFluidField;
  readonly backlash = new InkBacklashField();
  private readonly backlashCorners?: InkBacklashCorners;
  readonly radiance: InkRadiancePass;
  private readonly miracleQuality: InkMiracleQuality;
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
    const renderer = scene.game.renderer;
    if ("gl" in renderer) renderer.on("losewebgl", this.discardGlResources);
    else this.backlashCorners = new InkBacklashCorners(scene);
    installSnowGpuTimer(scene);
    this.fluid = new InkFluidField(highQuality, reducedMotion);
    this.radiance = new InkRadiancePass(highQuality, reducedMotion);
    this.miracleQuality = new InkMiracleQuality(highQuality, reducedMotion);
  }

  private readonly splatRift = (wx: number, wy: number, sign: number): void => {
    this.splatWorld(wx, wy, 0.055, 0, 0, sign * 0.55, -0.18, 0.14, 0.24);
    if (this.backlash.active) this.backlash.addRift(wx, wy);
  };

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

  burstDefeat(x: number, y: number): boolean {
    if (this.fluid.mode === "curlFallback" || this.fluid.format === "none")
      return false;
    this.splatWorld(x, y - 9, 0.036, 0, 0.36, 0.12, 0.05, 0.2, 0);
    return true;
  }

  markRadianceDirty(): void {
    this.bounds.signature = "";
  }

  updateQuality(fps: number, state: RunState, sys: Systems, sec: number) {
    const gpuMs = readGpuFrameMs(this.scene);
    this.fluid.updateQuality(gpuMs, fps);
    this.radiance.updateQuality(gpuMs, fps);
    this.miracleQuality.update(gpuMs, fps);
    const ink = getInkState(state);
    const loss =
      ink.maxHpPenalty > 0
        ? ink.maxHpPenalty /
          Math.max(1, heroMaxHp(sys.data, state.inventory, state.heroId))
        : 0;
    const strength = inkBacklashStrength(
      loss,
      ink.erosionSec / INK_LIMITS.erosionDurationSec,
      ink.backlashSec /
        (INK_LIMITS.backlashBaseSec + 4 * INK_LIMITS.backlashPerStageSec),
    );
    this.backlashCorners?.sync(strength);
    this.backlash.sync(
      sec,
      strength,
      this.backlashCorners ? "low" : this.miracleQuality.tier,
    );
    return this.miracleQuality.tier;
  }

  private readonly discardGlResources = (): void => {
    this.fluid.discardLostContext();
    this.radiance.discardLostContext();
    this.backlash.discardLostContext();
    this.markRadianceDirty();
  };

  reset(postFx?: InkWorldPostFX | null): void {
    postFx?.setFluidField(null);
    postFx?.setRadiancePass(null);
    postFx?.setBacklashField(null);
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
    postFx.setBacklashField(this.backlash);
    this.backlash.beginRifts();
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
    this.reset(postFx);
    const r = this.scene.game.renderer;
    if ("gl" in r) r.off("losewebgl", this.discardGlResources);
    const gl = "gl" in r ? r.gl : undefined;
    this.fluid.destroy(gl);
    this.backlash.destroy();
    this.backlashCorners?.destroy();
    this.radiance.destroy(gl);
  }
}
