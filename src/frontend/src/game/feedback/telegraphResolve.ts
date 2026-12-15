import type { EnemyDef } from "@/core/dataTypes";
import type { EnemyState } from "@/core/types";
import { ratio01 } from "@/systems/combat/combatMath";
import { bossEnemyWindup, currentMove } from "@/systems/combat/enemyAi";
import { categoryOf } from "@/systems/combat/spawnRules";
import type { TelegraphPreset } from "./combatFeelPresets";

const ORDINARY_LIMIT = 12;

export class SeedAttackView {
  kind: "sweep" | "lunge" | "charge" | "projectile" | "aoe" = "sweep";
  windupSec = 0;
  reachTiles = 0;
  arcDegrees = 100;
}

function resolveTelegraphMove(
  def: EnemyDef,
  enemy: EnemyState,
  out: SeedAttackView,
): boolean {
  const stage = def.seedType ? def.phases?.[enemy.wardenPhase ?? 0] : undefined;
  const override = stage?.overrides?.attack;
  const attack = def.attack;
  out.windupSec = override?.windupSec ?? attack.windupSec ?? 0.4;
  out.arcDegrees = 100;
  switch (stage?.seedType ?? def.seedType) {
    case "lunge":
      out.kind = "lunge";
      out.reachTiles = override?.distanceTiles ?? attack.distanceTiles ?? 2.5;
      break;
    case "stalk_melee":
      out.kind = "sweep";
      out.reachTiles = override?.reachTiles ?? attack.reachTiles ?? 1.5;
      out.arcDegrees = 130;
      break;
    case "ranged_telegraph":
      out.kind =
        (override?.mode ?? attack.mode) === "aoe" ? "aoe" : "projectile";
      out.reachTiles =
        out.kind === "aoe"
          ? (override?.radiusTiles ?? attack.radiusTiles ?? 1.2)
          : (override?.preferredTiles ?? attack.preferredTiles ?? 5);
      break;
    default: {
      const move = currentMove(def, enemy);
      if (!move) return false;
      out.kind = move.type;
      out.windupSec = move.windupSec;
      const reach =
        move.type === "lunge" || move.type === "charge"
          ? move.distanceTiles
          : move.rangeTiles;
      out.reachTiles = reach ?? move.triggerRangeTiles;
      out.arcDegrees = move.arcDegrees ?? 100;
    }
  }
  return true;
}

/** Reuse the current move and the high-water mark of deferred warnings across frames. */
export class TelegraphFrame<T extends { width: number; height: number }> {
  readonly move = new SeedAttackView();
  readonly commits: {
    id: string;
    move: SeedAttackView;
    progress: number;
    perfect: boolean;
  }[] = [];
  commitCount = 0;
  private ordinaryCount = 0;
  progress = 0;
  alpha = 1;

  constructor(
    private readonly opts: TelegraphPreset,
    private readonly intersects: (
      view: T,
      left: number,
      right: number,
      top: number,
      bottom: number,
      padding: number,
    ) => boolean,
  ) {}

  begin(): void {
    this.commitCount = 0;
    this.ordinaryCount = 0;
  }

  /** Only immediate warnings return true. Commits are painted in a second pass. */
  resolve(
    id: string,
    enemy: EnemyState,
    def: EnemyDef,
    windupMultiplier: number,
    tileSize: number,
    hero: { x: number; y: number },
    view: T,
  ): boolean {
    const { opts, intersects } = this;
    const boss = enemy.bossFsm;
    const move = this.move;
    const tell = boss && bossEnemyWindup(enemy, def, windupMultiplier);
    if (boss && tell) {
      const beat = tell.move;
      move.kind = beat.kind;
      move.reachTiles = beat.reachTiles;
      move.arcDegrees = beat.arcDegrees;
      move.windupSec = boss.durationSec;
    } else {
      if (!resolveTelegraphMove(def, enemy, move)) return false;
      move.windupSec *= windupMultiplier;
    }

    const reach = move.reachTiles * tileSize;
    const padding = reach + Math.max(8, opts.lineWidthPx / 2 + 3);
    // A ranged enemy outside the camera can still aim into the viewport.
    const aimed = move.kind === "aoe" || move.kind === "projectile";
    const tx = (aimed ? enemy.aimX : undefined) ?? enemy.x;
    const ty = (aimed ? enemy.aimY : undefined) ?? enemy.y;
    const x = move.kind === "aoe" ? tx : enemy.x;
    const y = move.kind === "aoe" ? ty : enemy.y;
    if (
      view.width > 0 &&
      view.height > 0 &&
      !intersects(
        view,
        Math.min(x, tx),
        Math.max(x, tx),
        Math.min(y, ty),
        Math.max(y, ty),
        padding,
      )
    )
      return false;

    const windup = Math.max(1e-4, move.windupSec);
    const remaining = Math.max(
      0,
      Math.min(
        windup,
        boss?.remainingSec ??
          (opts.windupTimerMode === "remaining"
            ? enemy.phaseSec
            : windup - enemy.phaseSec),
      ),
    );
    const timing = tell?.cue.parry ?? null;
    const committing = boss
      ? timing !== null
      : remaining <= opts.commitWindowSec;
    const perfect = timing === "perfect";
    const nearCommit =
      committing &&
      Math.hypot(tx - hero.x, ty - hero.y) <= reach + 2 * tileSize;
    if (
      !boss &&
      !enemy.boss &&
      !nearCommit &&
      categoryOf(enemy.enemyId) !== "elite"
    ) {
      if (this.ordinaryCount >= ORDINARY_LIMIT) return false;
      this.ordinaryCount++;
    }

    const progress = tell?.cue.progress ?? 1 - ratio01(remaining, windup);
    if (committing) {
      const slot = this.commits[this.commitCount];
      if (slot) {
        slot.id = id;
        slot.progress = progress;
        slot.perfect = perfect;
        Object.assign(slot.move, move);
      } else this.commits.push({ id, move: { ...move }, progress, perfect });
      this.commitCount++;
      return false;
    }
    this.progress = progress;
    this.alpha = tell?.cue.delayed
      ? tell.cue.holding
        ? 0.48
        : 0.76 + 0.18 * Math.cos(progress * Math.PI * 3)
      : 1;
    return true;
  }
}
