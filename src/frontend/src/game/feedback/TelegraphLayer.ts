import { getEnemy } from "@/core/gameData";
import type { EnemyState, RunState, Systems } from "@/core/types";
import { BOSS_TIMING, bossIsTelling } from "@/systems/combat/bossFsm";
import { ratio01, safeUnit } from "@/systems/combat/combatMath";
import { difficultyModifiers } from "@/systems/combat/difficultyContracts";
import Phaser from "phaser";
import { PERFECT_PARRY_COLOR, TelegraphDrawing } from "./TelegraphDrawing";
import { COMBAT_FEEL_PRESETS, type TelegraphPreset } from "./combatFeelPresets";
import { type SeedAttackView, TelegraphFrame } from "./telegraphResolve";

const DEFAULT_DIRECTION = safeUnit(0, 0);

export class TelegraphLayer {
  private readonly opts: TelegraphPreset & { iceRamLane?: boolean };
  private drawing: TelegraphDrawing | null;
  private readonly frame: TelegraphFrame<Phaser.Geom.Rectangle>;
  private readonly diamond = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ];

  constructor(
    private readonly scene: Phaser.Scene,
    options: Partial<TelegraphPreset> & { iceRamLane?: boolean } = {},
  ) {
    this.opts = { ...COMBAT_FEEL_PRESETS.telegraph, ...options };
    this.frame = new TelegraphFrame(
      this.opts,
      Phaser.Geom.Intersects.RectangleToValues,
    );
    this.drawing = new TelegraphDrawing(scene, this.opts);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    scene.events.once(Phaser.Scenes.Events.DESTROY, this.destroy, this);
  }

  syncFromState(state: RunState, sys: Systems, _timeSec: number): void {
    const drawing = this.drawing;
    if (!drawing) return;
    drawing.begin();
    const tileSize = sys.data.tileSize;
    const windupMultiplier = difficultyModifiers(state).enemyWindupMultiplier;
    const view = this.scene.cameras.main.worldView;
    const frame = this.frame;
    frame.begin();
    for (const id in state.enemiesById) {
      const enemy = state.enemiesById[id];
      if (enemy.hp <= 0) continue;
      const boss = enemy.bossFsm;
      if (boss?.phase === "staggered") {
        if (view.contains(enemy.x, enemy.y)) {
          const radius = tileSize * 0.85;
          const ratio = ratio01(boss.remainingSec, BOSS_TIMING.staggerSec);
          const g = drawing.path();
          g.lineStyle(3, this.opts.outlineColor).strokeCircle(
            enemy.x,
            enemy.y,
            radius,
          );
          g.lineStyle(2, PERFECT_PARRY_COLOR)
            .beginPath()
            .arc(
              enemy.x,
              enemy.y,
              radius,
              -Math.PI / 2,
              Math.PI * (ratio * 2 - 0.5),
            )
            .strokePath();
        }
        continue;
      }
      if (boss ? !bossIsTelling(boss) : enemy.phase !== "windup") continue;
      const def = getEnemy(sys.data, enemy.enemyId);
      if (
        frame.resolve(
          id,
          enemy,
          def,
          windupMultiplier,
          tileSize,
          state.hero,
          view,
        )
      ) {
        this.drawMoveTelegraph(
          drawing,
          enemy,
          frame.move,
          tileSize,
          frame.progress,
          false,
          false,
          frame.alpha,
        );
      }
    }
    // Commit warnings are painted above ordinary warnings.
    for (let i = 0; i < frame.commitCount; i++) {
      const { id, move, progress, perfect } = frame.commits[i];
      const enemy = state.enemiesById[id];
      this.drawMoveTelegraph(
        drawing,
        enemy,
        move,
        tileSize,
        progress,
        true,
        perfect,
      );
    }
    drawing.end();
  }

  private drawMoveTelegraph(
    drawing: TelegraphDrawing,
    enemy: EnemyState,
    move: SeedAttackView,
    tileSize: number,
    progress: number,
    committing: boolean,
    perfect = false,
    alpha = 1,
  ): void {
    const reach = move.reachTiles * tileSize;
    const ox = Math.round(enemy.x);
    const oy = Math.round(enemy.y);
    const magnitude = Math.hypot(enemy.dirX, enemy.dirY);
    const hasDirection = magnitude > 1e-6 && Number.isFinite(magnitude);
    const ux = hasDirection ? enemy.dirX / magnitude : DEFAULT_DIRECTION.x;
    const uy = hasDirection ? enemy.dirY / magnitude : DEFAULT_DIRECTION.y;
    if (
      this.opts.iceRamLane &&
      move.kind === "charge" &&
      enemy.enemyId === "ice_ram"
    ) {
      drawing.iceRamLane(ox, oy, ux, uy, reach, progress, committing);
      return;
    }
    if (move.kind === "charge" || move.kind === "lunge") {
      drawing.linear(ox, oy, ux, uy, reach, progress, committing, perfect);
      return;
    }

    const g = drawing.path();
    const border = perfect
      ? PERFECT_PARRY_COLOR
      : committing
        ? this.opts.commitFlashColor
        : this.opts.borderColor;
    switch (move.kind) {
      case "sweep": {
        const halfArc = Phaser.Math.DegToRad(move.arcDegrees) / 2;
        const angle = Math.atan2(uy, ux);
        const start = angle - halfArc;
        const end = angle + halfArc;
        g.fillStyle(this.opts.fillColor, this.opts.fillAlpha);
        g.beginPath()
          .slice(ox, oy, reach, start, end, false)
          .closePath()
          .fillPath();
        if (progress > 0) {
          g.fillStyle(this.opts.fillColor, this.opts.progressAlpha * alpha);
          g.beginPath()
            .slice(ox, oy, reach * progress, start, end, false)
            .closePath()
            .fillPath();
        }
        g.beginPath().slice(ox, oy, reach, start, end, false).closePath();
        g.lineStyle(4, this.opts.outlineColor).strokePath();
        g.lineStyle(2, border, alpha).strokePath();
        break;
      }
      case "aoe": {
        const tx = Math.round(enemy.aimX ?? ox);
        const ty = Math.round(enemy.aimY ?? oy);
        g.fillStyle(this.opts.fillColor, this.opts.fillAlpha);
        g.fillCircle(tx, ty, reach);
        if (progress > 0) {
          g.fillStyle(this.opts.fillColor, this.opts.progressAlpha);
          g.fillCircle(tx, ty, reach * progress);
        }
        g.lineStyle(4, this.opts.outlineColor).strokeCircle(tx, ty, reach);
        g.lineStyle(2, border).strokeCircle(tx, ty, reach);
        break;
      }
      case "projectile": {
        const tx = Math.round(enemy.aimX ?? ox + ux * reach);
        const ty = Math.round(enemy.aimY ?? oy + uy * reach);
        this.drawProjectile(g, ox, oy, tx, ty, border, progress);
        break;
      }
    }
  }

  private drawProjectile(
    g: Phaser.GameObjects.Graphics,
    ox: number,
    oy: number,
    tx: number,
    ty: number,
    border: number,
    progress: number,
  ): void {
    const dx = tx - ox;
    const dy = ty - oy;
    const distance = Math.hypot(dx, dy);
    const { outlineColor, projectileAimAlpha, fillColor, progressAlpha } =
      this.opts;
    if (distance > 1e-4) {
      const ux = dx / distance;
      const uy = dy / distance;
      for (let width = 4; width >= 2; width -= 2) {
        g.lineStyle(
          width,
          width === 4 ? outlineColor : border,
          projectileAimAlpha,
        );
        for (let d = 0; d < distance; d += 14) {
          const end = Math.min(d + 8, distance);
          g.lineBetween(
            Math.round(ox + ux * d),
            Math.round(oy + uy * d),
            Math.round(ox + ux * end),
            Math.round(oy + uy * end),
          );
        }
      }
      if (progress > 0) {
        const px = Math.round(ox + dx * progress);
        const py = Math.round(oy + dy * progress);
        g.lineStyle(4, outlineColor).lineBetween(ox, oy, px, py);
        g.lineStyle(2, border).lineBetween(ox, oy, px, py);
      }
    }

    const [top, right, bottom, left] = this.diamond;
    top.x = bottom.x = tx;
    right.y = left.y = ty;
    top.y = ty - 6;
    right.x = tx + 6;
    bottom.y = ty + 6;
    left.x = tx - 6;
    g.fillStyle(fillColor, progressAlpha).fillPoints(this.diamond, true);
    g.lineStyle(4, outlineColor).strokePoints(this.diamond, true);
    g.lineStyle(2, border).strokePoints(this.diamond, true);
  }

  destroy(): void {
    if (!this.drawing) return;
    this.scene.events.off(Phaser.Scenes.Events.SHUTDOWN, this.destroy, this);
    this.scene.events.off(Phaser.Scenes.Events.DESTROY, this.destroy, this);
    this.drawing.destroy();
    this.drawing = null;
  }
}
