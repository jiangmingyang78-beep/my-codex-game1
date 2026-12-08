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
import { InkAudioEngine } from "../audio/inkAudio";
import type { CombatFeelController } from "../feedback/CombatFeelController";

import { InkOverlay } from "./inkOverlay";
import { InkParticles } from "./inkParticles";

/** Bridges Ink PostFX uniforms, overlay camera, 300ms impact VFX, scar borders, and Web Audio. */
export class InkVfxAudioController {
  private postFx: InkWorldPostFX | null = null;
  private lastX = Number.NaN;
  private lastY = 0;
  private adaptiveCross = false;
  private readonly preferCross: boolean;
  private readonly mainCamera: Phaser.Cameras.Scene2D.Camera;
  private readonly overlay: InkOverlay;
  private readonly audio = new InkAudioEngine();
  private readonly particles: InkParticles;
  private waveElapsed = 1;
  private waveDuration = 0.45;
  private waveOrigin = { x: 0, y: 0 };
  private waveRevert = false;
  private invertFlashSec = 0;
  private chromaSplitSec = 0;
  private brushSweepSec = 0;
  private brushFlushPending = false;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly combatFeel: CombatFeelController,
    private readonly onPeakFlush: () => void,
    reducedMotion: boolean,
  ) {
    this.mainCamera = scene.cameras.main;
    this.preferCross =
      reducedMotion ||
      !scene.game.device.os.desktop ||
      (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4);
    this.overlay = new InkOverlay(scene, reducedMotion);
    this.particles = new InkParticles(scene, reducedMotion);
  }

  processEvents(
    events: readonly GameEvent[],
    state: RunState,
    sys: Systems,
  ): void {
    for (const ev of events) {
      if (ev.type === EVT.inkStageChanged) {
        const stage = Number(ev.payload.stage) as InkStage;
        const revert = ev.payload.revert === true;
        this.waveOrigin = { x: ev.x ?? state.hero.x, y: ev.y ?? state.hero.y };
        this.waveRevert = revert;
        this.waveElapsed = 0;
        this.waveDuration = revert ? 0.5 : 0.45;
        if (!revert) {
          this.combatFeel.triggerHitstop(40, true);
          this.particles.absorb(state.hero.x, state.hero.y, stage);
          this.audio.playInkDrop(stage);
        } else {
          this.chromaSplitSec = 0.25;
          this.combatFeel.triggerImpact(
            35,
            { durationMs: 140, intensity: 0.005 },
            0.015,
          );
          this.audio.playColorBacklash();
        }
      } else if (ev.type === EVT.inkSealToggled) {
        this.audio.playSealStamp(ev.payload.active === true);
      } else if (ev.type === EVT.inkWorldReshaped) {
        this.combatFeel.triggerImpact(
          60,
          { durationMs: 180, intensity: 0.007 },
          0.024,
          true,
        );
        this.invertFlashSec = 0.12;
        this.brushSweepSec = 0.28;
        this.brushFlushPending = true;
        this.audio.playBrushSweep();
        const scars = ev.payload.scarTiles as
          | { tx: number; ty: number }[]
          | undefined;
        if (scars?.length)
          this.overlay.drawScarTiles(scars, sys.world.tileSize);
      }
    }
  }

  update(state: RunState, sys: Systems, sec: number, timeSec: number): void {
    const ink = getInkState(state);
    this.audio.syncStage(ink.stage);

    if (this.waveElapsed < this.waveDuration) {
      this.waveElapsed = Math.min(this.waveDuration, this.waveElapsed + sec);
    }
    const t = this.waveElapsed / this.waveDuration;
    const waveRadius = t >= 1 ? 2.0 : (1 - (1 - t) ** 3) * 1.45;

    if (this.invertFlashSec > 0)
      this.invertFlashSec = Math.max(0, this.invertFlashSec - sec);
    if (this.chromaSplitSec > 0)
      this.chromaSplitSec = Math.max(0, this.chromaSplitSec - sec);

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

    const active =
      ink.stage > 0 ||
      t < 1 ||
      this.invertFlashSec > 0 ||
      this.chromaSplitSec > 0;
    if (!active) {
      if (this.postFx) this.postFx = setInkPostFxActive(this.scene, false);
      this.lastX = Number.NaN;
      return;
    }
    this.postFx ??= setInkPostFxActive(this.scene, true);
    if (!this.postFx) return;

    const u = this.postFx.inputs;
    const { x, y } = state.hero;
    const speed =
      sec > 0 && Number.isFinite(this.lastX)
        ? Math.hypot(x - this.lastX, y - this.lastY) / sec
        : 0;
    this.lastX = x;
    this.lastY = y;
    const fps = this.scene.game.loop.actualFps;
    if (fps < 45) this.adaptiveCross = true;
    else if (fps > 55) this.adaptiveCross = false;
    u.lowQuality = this.preferCross || this.adaptiveCross;
    u.stage = ink.stage;
    u.prevStage = ink.prevStage;
    u.waveRadius = waveRadius;
    u.originX = this.waveOrigin.x;
    u.originY = this.waveOrigin.y;
    u.revert = this.waveRevert;
    u.sealX = seal?.x ?? 0;
    u.sealY = seal?.y ?? 0;
    u.sealRadius = radius;
    u.invertFlash = this.invertFlashSec / 0.12;
    u.chromaSplit = this.chromaSplitSec / 0.25;
    u.brushDryness =
      ink.stage < 4 && ink.prevStage < 4
        ? 0
        : isHeroDashActive(state) || this.brushSweepSec > 0
          ? 1
          : Math.min(1, speed / 120);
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
    // The camera manager clears its main reference before the scene's cleanup.
    if (this.postFx) this.mainCamera.removePostPipeline(this.postFx);
    this.audio.destroy();
    this.particles.destroy();
    this.overlay.destroy();
  }
}
