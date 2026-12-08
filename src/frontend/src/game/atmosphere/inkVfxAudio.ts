import { EVT } from "@/core/events";
import type { GameEvent, RunState, Systems } from "@/core/types";
import type { InkStage } from "@/systems/ink/inkAbilityConfig";
import { getInkState } from "@/systems/ink/inkWorldSim";
import { isHeroDashActive } from "@/systems/movement";
import type Phaser from "phaser";
import {
  type InkWorldPostFX,
  setInkPostFxActive,
} from "../../render/lighting/InkWorldPostFX";
import { inkTuning } from "../../render/lighting/inkTuning";
import { InkAudioEngine } from "../audio/inkAudio";
import type { CombatFeelController } from "../feedback/CombatFeelController";
import { InkBeatState } from "./inkBeatState";
import { InkFluidBridge } from "./inkFluidBridge";
import { InkOverlay } from "./inkOverlay";
import { InkParticles } from "./inkParticles";

const decay = (v: number, dt: number) => (v > dt ? v - dt : 0);

/** Bridges Ink PostFX uniforms, 3-beat bursts, overlay camera, scar borders & audio. */
export class InkVfxAudioController {
  private postFx: InkWorldPostFX | null = null;
  private lastX = Number.NaN;
  private lastY = 0;
  private velX = 0;
  private velY = 0;
  private adaptiveCross = false;
  private readonly preferCross: boolean;
  private readonly mainCamera: Phaser.Cameras.Scene2D.Camera;
  private readonly overlay: InkOverlay;
  private readonly audio = new InkAudioEngine();
  private readonly particles: InkParticles;
  private readonly fluid: InkFluidBridge;
  private readonly beats = new InkBeatState();
  private invertFlashSec = 0;
  private chromaSplitSec = 0;
  private brushSweepSec = 0;
  private brushFlushPending = false;
  private riftPulseSec = 0;
  private letterboxBoostSec = 0;
  private letterboxLevel = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly combatFeel: CombatFeelController,
    private readonly onPeakFlush: () => void,
    private readonly reducedMotion: boolean,
  ) {
    this.mainCamera = scene.cameras.main;
    this.preferCross =
      reducedMotion ||
      !scene.game.device.os.desktop ||
      (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4);
    this.overlay = new InkOverlay(scene, reducedMotion);
    this.particles = new InkParticles(scene, reducedMotion);
    this.fluid = new InkFluidBridge(
      scene,
      this.overlay,
      !this.preferCross,
      reducedMotion,
    );
  }

  private triggerDecree(
    ox: number,
    oy: number,
    durationMs: number,
    intensity: number,
    zoomAmount: number,
    flashMs: number,
  ): void {
    this.combatFeel.triggerImpact(
      50,
      { durationMs, intensity },
      zoomAmount,
      true,
    );
    this.beats.triggerDecree(ox, oy, flashMs);
  }

  processEvents(
    events: readonly GameEvent[],
    state: RunState,
    sys: Systems,
  ): void {
    const flashMs = inkTuning.impactFlashMs;
    for (const ev of events) {
      const ox = ev.x ?? state.hero.x;
      const oy = ev.y ?? state.hero.y;
      if (ev.type === EVT.inkStageChanged) {
        const stage = Number(ev.payload.stage) as InkStage;
        const revert = ev.payload.revert === true;
        if (!revert) {
          this.triggerDecree(ox, oy, 150, 0.006, 0.04, flashMs);
          this.fluid.burstStage(ox, oy);
          this.particles.absorb(state.hero.x, state.hero.y, stage);
          this.audio.playInkDrop(stage);
          this.audio.playDecreeVacuumAndChime(stage);
        } else {
          this.beats.triggerRevert(ox, oy);
          this.chromaSplitSec = 0.25;
          this.combatFeel.triggerImpact(
            35,
            { durationMs: 140, intensity: 0.005 },
            0.015,
          );
          this.audio.playColorBacklash();
        }
      } else if (ev.type === EVT.inkSealToggled) {
        this.fluid.markRadianceDirty();
        this.audio.playSealStamp(ev.payload.active === true);
      } else if (ev.type === EVT.inkWorldReshaped) {
        const hx = state.hero.x;
        const hy = state.hero.y;
        this.triggerDecree(hx, hy, 180, 0.0075, 0.045, flashMs * (50 / 48));
        this.fluid.burstReshape(hx, hy);
        this.invertFlashSec = 0.12;
        this.brushSweepSec = 0.28;
        this.brushFlushPending = true;
        this.letterboxBoostSec = 0.65;
        this.audio.playBrushSweep();
        this.audio.playDecreeVacuumAndChime(4);
        const scars = ev.payload.scarTiles as
          | { tx: number; ty: number }[]
          | undefined;
        if (scars?.length)
          this.overlay.drawScarTiles(scars, sys.world.tileSize);
      } else if (ev.type === EVT.inkRiftHarvested) {
        this.triggerDecree(ox, oy, 150, 0.006, 0.04, flashMs * 0.875);
        this.fluid.burstRift(ox, oy);
        this.riftPulseSec = 0.45;
        this.audio.playRiftTear();
        this.audio.playDecreeVacuumAndChime(4);
      }
    }
  }

  update(state: RunState, sys: Systems, sec: number, timeSec: number): void {
    const ink = getInkState(state);
    this.audio.syncStage(ink.stage);
    this.beats.advance(sec, this.reducedMotion);
    this.invertFlashSec = decay(this.invertFlashSec, sec);
    this.chromaSplitSec = decay(this.chromaSplitSec, sec);
    this.riftPulseSec = decay(this.riftPulseSec, sec);
    this.letterboxBoostSec = decay(this.letterboxBoostSec, sec);

    const targetBox = ink.stage === 4 || this.letterboxBoostSec > 0 ? 1 : 0;
    if (sec > 0) {
      const rate = targetBox > this.letterboxLevel ? 10 : 22;
      this.letterboxLevel +=
        (targetBox - this.letterboxLevel) * (1 - Math.exp(-sec * rate));
      if (Math.abs(targetBox - this.letterboxLevel) < 0.01)
        this.letterboxLevel = targetBox;
    }

    this.updateBrushSweep(sec);
    const seal = ink.seal;
    const radius = this.overlay.update(
      state,
      sys,
      ink,
      timeSec,
      this.brushSweepSec > 0,
    );
    this.particles.update(state, ink.stage, sec);
    const fps = this.scene.game.loop.actualFps;
    this.fluid.updateQuality(fps);

    const active =
      ink.stage > 0 ||
      this.beats.isActive ||
      this.invertFlashSec > 0 ||
      this.chromaSplitSec > 0 ||
      this.letterboxLevel > 0.01;
    if (!active) {
      this.fluid.reset(this.postFx);
      if (this.postFx) this.postFx = setInkPostFxActive(this.scene, false);
      this.lastX = Number.NaN;
      return;
    }
    this.postFx ??= setInkPostFxActive(this.scene, true);
    if (!this.postFx) return;

    const u = this.postFx.inputs;
    const { x, y } = state.hero;
    const dx = Number.isFinite(this.lastX) ? x - this.lastX : 0;
    const dy = Number.isFinite(this.lastX) ? y - this.lastY : 0;
    const speed =
      sec > 0 && Number.isFinite(this.lastX) ? Math.hypot(dx, dy) / sec : 0;
    if (speed > 2) {
      const len = Math.hypot(dx, dy) || 1;
      this.velX = dx / len;
      this.velY = dy / len;
    }
    this.lastX = x;
    this.lastY = y;
    const dash = isHeroDashActive(state);
    if (fps < 45) this.adaptiveCross = true;
    else if (fps > 55) this.adaptiveCross = false;
    u.lowQuality = this.preferCross || this.adaptiveCross;
    u.stage = ink.stage;
    u.prevStage = ink.prevStage;
    u.waveRadius = this.beats.waveRadius;
    u.originX = this.beats.originX;
    u.originY = this.beats.originY;
    u.revert = this.beats.revert;
    u.sealX = seal?.x ?? 0;
    u.sealY = seal?.y ?? 0;
    u.sealRadius = radius;
    u.invertFlash = this.invertFlashSec / 0.12;
    u.chromaSplit = this.chromaSplitSec / 0.25;
    u.beatId = this.beats.beatId;
    u.beatProgress = this.beats.beatProgress;
    u.beatStrength = this.beats.beatStrength;
    u.impactFlash =
      this.beats.beatId === 1 || this.beats.beatId === 2
        ? this.beats.beatStrength
        : 0;
    u.eclipseOriginX = this.beats.originX;
    u.eclipseOriginY = this.beats.originY;
    u.eclipseProgress = this.beats.eclipseProgress;
    u.heroVelX = this.velX;
    u.heroVelY = this.velY;
    u.heroSpeed = Math.min(1, speed / 120);
    u.riftIntensity = this.riftPulseSec / 0.45;
    u.brushDryness =
      ink.stage < 4 && ink.prevStage < 4
        ? 0
        : dash || this.brushSweepSec > 0
          ? 1
          : u.heroSpeed;
    u.timeSec = timeSec;
    u.letterbox = this.reducedMotion
      ? ink.stage === 4
        ? 1
        : 0
      : this.letterboxLevel;
    u.lineBoil = ink.stage >= 3 ? (ink.stage === 4 ? 1 : 0.45) : 0;
    this.fluid.syncActive(this.postFx, state, sys, x, y, speed, dash, sec);
  }

  private updateBrushSweep(sec: number): void {
    if (this.brushSweepSec <= 0) return;
    this.brushSweepSec = Math.max(0, this.brushSweepSec - sec);
    const progress = 1 - this.brushSweepSec / 0.28;
    if (this.brushFlushPending && progress >= 0.45) {
      this.brushFlushPending = false;
      this.onPeakFlush();
    }
    this.overlay.brush(progress);
  }

  destroy(): void {
    this.fluid.destroy(this.postFx);
    if (this.postFx) this.mainCamera.removePostPipeline(this.postFx);
    this.audio.destroy();
    this.particles.destroy();
    this.overlay.destroy();
  }
}
