import type { RunState, Systems } from "@/core/types";
import { featureVisual } from "@/game/features/viewFeatureRegistry";
import { VISUAL } from "@/game/features/visualAttributes";
import { safeUnit } from "@/systems/combat/combatMath";
import { currentWeapon } from "@/systems/combat/heroAttack";
import { dashStartPosition, isHeroDashActive } from "@/systems/movement";
import Phaser from "phaser";
import { SlashPresentation } from "./ShortSlashSprite";
import { ATMOSPHERE_PRESETS } from "./atmospherePresets";
import { DashGhostPool } from "./dashGhostPool";
import { RiposteMotionVfx } from "./riposteMotionVfx";

const { slash } = ATMOSPHERE_PRESETS;
const THRUST_DURATION_MS = 130;
type HeroImage = Phaser.GameObjects.Sprite | Phaser.GameObjects.Image;

export class CombatMotionVfxLayer {
  private readonly slashes: SlashPresentation;
  private readonly riposte: RiposteMotionVfx;
  private readonly ghosts: DashGhostPool;
  private readonly reducedMotion: boolean;
  private slashInk = false;
  private thrustInk = false;
  private speed = 0;
  private turn = 0;
  private heading = 0;
  private heroX = Number.NaN;
  private heroY = 0;
  private readonly highlightSlashes: boolean;
  private highlightWasDrawn = false;
  private attackRunId: string | null = null;
  private previousAttackSec = 0;
  private suppressNextSlashSync = false;
  private elapsedMs = slash.durationMs;
  private slashX = 0;
  private slashY = 0;
  private facing = 0;
  private radius = 0;
  private halfArc = 0;
  private thrustElapsedMs = THRUST_DURATION_MS;
  private thrustX = 0;
  private thrustY = 0;
  private thrustDirX = 1;
  private thrustDirY = 0;
  private thrustRangePx = 0;
  private lastHeroSprite: HeroImage | null = null;
  private destroyed = false;

  constructor(
    private readonly scene: Phaser.Scene,
    options?: {
      reducedMotion?: boolean;
      slashDepth?: number;
      highlightSlashes?: boolean;
    },
  ) {
    this.reducedMotion = options?.reducedMotion ?? false;
    this.highlightSlashes = !!options?.highlightSlashes && !this.reducedMotion;
    const depth = options?.slashDepth ?? slash.depth;
    this.slashes = new SlashPresentation(scene, depth, this.highlightSlashes);
    this.riposte = new RiposteMotionVfx(scene, depth, this.reducedMotion);
    this.ghosts = new DashGhostPool(scene, this.reducedMotion);
    scene.events.on(Phaser.Scenes.Events.UPDATE, this.update, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    scene.events.once(Phaser.Scenes.Events.DESTROY, this.destroy, this);
  }

  triggerSlash(
    x: number,
    y: number,
    facingX: number,
    facingY: number,
    rangePx: number,
    arcDegrees: number,
    ink = false,
  ): void {
    if (this.destroyed || !(rangePx > 0) || !(arcDegrees > 0)) return;
    this.slashInk = ink;
    this.slashX = Math.round(x);
    this.slashY = Math.round(y);
    this.facing = Math.atan2(facingY, facingX);
    this.radius = rangePx;
    this.halfArc = Phaser.Math.DegToRad(Math.min(360, arcDegrees)) / 2;
    this.elapsedMs = 0;
    this.highlightWasDrawn = false;
    this.drawSlash();
  }

  syncRiposteAura(state: RunState, timeSec: number): void {
    if (!this.destroyed) this.riposte.drawAura(state, timeSec);
  }

  triggerCounterThrust(
    x: number,
    y: number,
    dirX: number,
    dirY: number,
    rangePx: number,
    heroSprite?: HeroImage | null,
    origin?: { x: number; y: number },
    ink = false,
  ): void {
    if (this.destroyed || !(rangePx > 0)) return;
    this.suppressNextSlashSync = true;
    const { x: ux, y: uy } = safeUnit(dirX, dirY);
    this.thrustInk = ink;
    this.thrustX = Math.round(x);
    this.thrustY = Math.round(y);
    this.thrustDirX = ux;
    this.thrustDirY = uy;
    this.thrustRangePx = rangePx;
    this.thrustElapsedMs = 0;
    this.drawCounterThrust();

    const sprite = heroSprite ?? this.lastHeroSprite;
    if (sprite?.visible && !ink)
      this.ghosts.counter(
        sprite,
        x,
        y,
        origin?.x ?? x - ux * 24,
        origin?.y ?? y - uy * 24,
      );
  }

  /** Compatibility entry point for consumers that still observe attack timers. */
  syncHeroSlash(state: RunState, sys: Systems): void {
    if (this.destroyed) return;
    if (state.runId !== this.attackRunId) {
      this.attackRunId = state.runId;
      this.previousAttackSec = 0;
    }
    const started = state.hero.attackAnimSec > this.previousAttackSec;
    this.previousAttackSec = state.hero.attackAnimSec;
    if (!started) return;
    if (this.suppressNextSlashSync) {
      this.suppressNextSlashSync = false;
      return;
    }
    this.triggerHeroSlash(state, sys);
  }

  triggerHeroSlash(state: RunState, sys: Systems): void {
    if (this.destroyed) return;
    this.attackRunId = state.runId;
    this.previousAttackSec = state.hero.attackAnimSec;
    const { x, y, facingX, facingY } = state.hero;
    const weapon = currentWeapon(state, sys);
    this.triggerSlash(
      x,
      y,
      facingX,
      facingY,
      weapon.rangeTiles * sys.data.tileSize,
      weapon.arcDegrees,
      featureVisual(state, VISUAL.boldCombat) > 0,
    );
  }

  syncDashAfterimage(
    state: RunState,
    heroSprite: HeroImage | null,
    dtMs: number,
  ): void {
    if (this.destroyed) return;
    const { x, y, facingX, facingY } = state.hero;
    const heading = Math.atan2(facingY, facingX);
    this.turn = Math.sin(heading - this.heading);
    this.heading = heading;
    this.speed =
      dtMs > 0 && Number.isFinite(this.heroX)
        ? (Math.hypot(x - this.heroX, y - this.heroY) * 1000) / dtMs
        : 0;
    this.heroX = x;
    this.heroY = y;
    if (heroSprite) this.lastHeroSprite = heroSprite;
    if (!heroSprite?.visible || !isHeroDashActive(state)) {
      this.ghosts.reset();
      return;
    }
    const origin = dashStartPosition(state);
    this.ghosts.dash(
      heroSprite,
      dtMs,
      featureVisual(state, VISUAL.boldCombat) > 0,
      origin?.x ?? x,
      origin?.y ?? y,
    );
  }

  private update(_time: number, dtMs: number): void {
    if (this.destroyed) return;
    if (this.elapsedMs < slash.durationMs || this.highlightWasDrawn) {
      const next = this.elapsedMs + Math.max(0, dtMs);
      const highlight =
        this.highlightSlashes &&
        this.elapsedMs < slash.highlightAtMs &&
        next >= slash.highlightAtMs;
      this.elapsedMs = next;
      this.highlightWasDrawn = highlight;
      this.drawSlash(highlight);
    }
    if (this.thrustElapsedMs < THRUST_DURATION_MS) {
      this.thrustElapsedMs += dtMs;
      this.drawCounterThrust();
    }
    this.ghosts.update(dtMs);
  }

  private drawCounterThrust(): void {
    this.riposte.drawThrust(
      this.thrustX,
      this.thrustY,
      this.thrustDirX,
      this.thrustDirY,
      this.thrustRangePx,
      this.thrustElapsedMs / THRUST_DURATION_MS,
      this.thrustInk,
    );
  }

  private drawSlash(highlight = false): void {
    const progress =
      (highlight ? slash.highlightAtMs : this.elapsedMs) / slash.durationMs;
    this.slashes.draw(
      this.slashX,
      this.slashY,
      this.facing,
      this.radius,
      this.halfArc,
      progress,
      highlight,
      this.reducedMotion,
      this.slashInk,
      this.speed,
      this.turn,
    );
  }

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.scene.events.off(Phaser.Scenes.Events.UPDATE, this.update, this);
    this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    this.scene.events.off(Phaser.Scenes.Events.DESTROY, this.destroy, this);
    this.slashes.destroy();
    this.riposte.destroy();
    this.ghosts.destroy();
  }
}
