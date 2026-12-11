import { EVT } from "@/core/events";
import { allowCameraShake, getPlayerFeedback } from "@/core/playerFeedback";
import type { GameEvent, RunState, Systems } from "@/core/types";
import { featureVisual } from "@/game/features/viewFeatureRegistry";
import { VISUAL } from "@/game/features/visualAttributes";
import Phaser from "phaser";
import { CameraComposition } from "../world/cameraComposition";
import { CameraZoomPulse } from "../world/cameraRig";
import { CombatHudMarkers } from "./CombatHudMarkers";
import { FloatingCombatText, type FloatingKind } from "./FloatingCombatText";
import { COMBAT_FEEL_PRESETS, type ShakeSpec } from "./combatFeelPresets";

export type { FloatingKind } from "./FloatingCombatText";

export interface CombatFeelOptions {
  reducedMotion?: boolean;
  shakeEnabled?: boolean;
}

export class CombatFeelController {
  private readonly scene: Phaser.Scene;
  private readonly reducedMotion: boolean;
  private readonly shakeEnabled: boolean;

  private readonly floatingText: FloatingCombatText;
  private readonly markers: CombatHudMarkers;
  private hitstopLeftMs = 0;
  private hitstopCdMs = 0;
  private lastHeroX = 0;
  private lastHeroY = 0;
  private heroTarget: Phaser.GameObjects.Sprite | null = null;
  private heroFlashLeftMs = 0;
  private heroFlashColor = 0xffd43b;
  private readonly cameraPulse: CameraZoomPulse;
  private readonly composition = new CameraComposition();
  private destroyed = false;

  constructor(scene: Phaser.Scene, options: CombatFeelOptions = {}) {
    this.scene = scene;
    this.reducedMotion = options.reducedMotion ?? false;
    this.shakeEnabled = options.shakeEnabled ?? true;
    this.cameraPulse = new CameraZoomPulse(scene.cameras.main);

    this.floatingText = new FloatingCombatText(scene);
    this.markers = new CombatHudMarkers(scene);

    this.scene.events.on(Phaser.Scenes.Events.UPDATE, this.onUpdate, this);
    this.scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    this.scene.events.once(Phaser.Scenes.Events.DESTROY, this.destroy, this);
  }

  setHeroTarget(target: Phaser.GameObjects.Sprite | null): void {
    this.heroTarget = target;
  }

  triggerHitstop(durationMs: number, force = false): void {
    if (this.reducedMotion || durationMs <= 0) return;
    if (!force && this.hitstopCdMs > 0) return;
    this.hitstopLeftMs = Math.max(this.hitstopLeftMs, durationMs);
    this.hitstopCdMs =
      durationMs + COMBAT_FEEL_PRESETS.hitstop.globalCooldownMs;
  }

  consumeStepDt(dtMs: number): number {
    return this.hitstopLeftMs > 0 ? 0 : dtMs;
  }

  private shake(spec: ShakeSpec, force = false): void {
    if (
      !this.shakeEnabled ||
      !allowCameraShake(getPlayerFeedback(), this.reducedMotion)
    )
      return;
    this.scene.cameras.main?.shake(spec.durationMs, spec.intensity, force);
  }

  setDirectorBreath(amount: number): void {
    this.cameraPulse.setBreath(
      this.shakeEnabled &&
        allowCameraShake(getPlayerFeedback(), this.reducedMotion)
        ? amount
        : 0,
    );
  }

  get baseCameraZoom(): number {
    return this.cameraPulse.baseZoom;
  }

  triggerImpact(
    hitstopMs: number,
    shake: ShakeSpec,
    zoomAmount: number,
    immediate = false,
  ): void {
    if (this.destroyed || this.reducedMotion) return;
    this.triggerHitstop(hitstopMs, true);
    this.shake(shake, immediate);
    if (zoomAmount > 0) this.cameraPulse.trigger(zoomAmount, immediate);
  }

  processEvents(events: readonly GameEvent[]): void {
    if (this.destroyed) return;
    const { hitstop, shake } = COMBAT_FEEL_PRESETS;
    let hasRiposteStrike = false;
    let hasBucklerRiposte = false;
    for (const ev of events) {
      if (ev.type === EVT.COMBAT_RIPOSTE_STRIKE) hasRiposteStrike = true;
      if (
        ev.type === EVT.COMBAT_RIPOSTE_ARMED &&
        ev.payload.trigger === "buckler_block"
      )
        hasBucklerRiposte = true;
      if (hasRiposteStrike && hasBucklerRiposte) break;
    }

    for (const ev of events) {
      if (
        ev.type === "element.cue.shatter" ||
        ev.type === "element.cue.polarity_shatter"
      )
        this.triggerHitstop(hitstop.heroStrikeMs);
      const px = ev.x ?? this.lastHeroX;
      const py = ev.y ?? this.lastHeroY;

      if (ev.type === EVT.hit && ev.payload.kind === "hurt") {
        this.shake(shake.heroHurt);
        this.triggerHitstop(hitstop.heroHurtMs);
        if (typeof ev.payload.amount === "number") {
          this.spawnFloatingNumber(
            px,
            py - 10,
            `-${Math.round(Math.abs(ev.payload.amount))}`,
            "heroHurt",
          );
        }
      } else if (ev.type === EVT.hit && ev.payload.kind !== "hurt") {
        if (!hasRiposteStrike) {
          this.shake(shake.heroStrike);
          this.triggerHitstop(hitstop.heroStrikeMs);
        }
        if (
          ev.x !== null &&
          ev.y !== null &&
          typeof ev.payload.damage === "number"
        ) {
          const isCrit = hasRiposteStrike || ev.payload.crit === true;
          this.spawnFloatingNumber(
            ev.x,
            ev.y - 8,
            String(Math.round(Math.abs(ev.payload.damage))),
            isCrit ? "crit" : "normal",
          );
        }
      } else if (ev.type === EVT.enemyDefeated) {
        this.shake(shake.kill);
        this.triggerHitstop(hitstop.killMs);
      } else if (ev.type === EVT.blocked) {
        if (!hasBucklerRiposte) {
          this.spawnFloatingNumber(px, py - 12, "Block", "block");
        }
      } else if (
        ev.type === EVT.campLit &&
        ev.payload.kind === "barrel_blast"
      ) {
        this.shake(shake.blast);
      } else if (ev.type === EVT.COMBAT_RIPOSTE_ARMED) {
        if (!Array.isArray(ev.payload.elements)) this.triggerHitstop(45, true);
        this.heroFlashLeftMs = 110;
        this.heroFlashColor = 0xffd43b;
        const label =
          ev.payload.trigger === "buckler_block"
            ? "Block"
            : "Get out of the way";
        this.spawnFloatingNumber(px, py - 14, label, "crit");
      } else if (ev.type === EVT.COMBAT_RIPOSTE_STRIKE) {
        const light = Math.round(Number(ev.payload.lightRestored) || 0);
        if (light > 0) {
          this.spawnFloatingNumber(px, py - 12, `+${light} Fire`, "heal");
        }
      }
    }
  }

  spawnFloatingNumber(
    x: number,
    y: number,
    text: string,
    kind: FloatingKind,
  ): void {
    if (!this.destroyed) this.floatingText.spawn(x, y, text, kind);
  }

  syncHudOverlays(state: RunState, sys: Systems, timeSec: number) {
    if (this.destroyed) return;
    if (!this.reducedMotion) {
      this.composition.update(
        this.scene.cameras.main,
        state,
        sys,
        this.scene.game.loop.delta,
      );
      this.cameraPulse.setInkStageFour(
        featureVisual(state, VISUAL.cameraMatte) > 0,
      );
    }
    this.lastHeroX = state.hero.x;
    this.lastHeroY = state.hero.y;

    if (
      this.heroFlashLeftMs > 0 &&
      this.heroTarget?.scene &&
      getPlayerFeedback().heroFlashes
    ) {
      this.heroTarget.setTintFill(this.heroFlashColor);
    }

    return this.markers.sync(state, sys, timeSec);
  }

  private onUpdate(_time: number, delta: number): void {
    if (this.destroyed) return;
    const dt = Math.max(0, delta);
    this.hitstopLeftMs = Math.max(0, this.hitstopLeftMs - dt);
    this.hitstopCdMs = Math.max(0, this.hitstopCdMs - dt);
    this.heroFlashLeftMs = Math.max(0, this.heroFlashLeftMs - dt);
    this.cameraPulse.update(dt);

    this.floatingText.update(dt);
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.onUpdate, this);
    this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    this.scene.events.off(Phaser.Scenes.Events.DESTROY, this.destroy, this);
    this.cameraPulse.reset();

    this.floatingText.destroy();
    this.markers.destroy();
    this.heroTarget = null;
  }
}
