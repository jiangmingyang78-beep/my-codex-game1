import type Phaser from "phaser";

export interface Point {
  x: number;
  y: number;
}

interface TimedMotion {
  startMs: number;
  durationMs: number;
  update(progress: number): void;
  complete(): void;
}

/** A frame-driven animation clock for the standalone Canvas renderer. */
export class SpringTimeline {
  timeMs = 0;
  private readonly motions = new Set<TimedMotion>();

  add(
    durationMs: number,
    delayMs: number,
    update: TimedMotion["update"],
    complete: TimedMotion["complete"],
  ) {
    const motion = {
      startMs: this.timeMs + delayMs,
      durationMs,
      update,
      complete,
    };
    this.motions.add(motion);
    return () => this.motions.delete(motion);
  }

  advance(dtMs: number): void {
    this.timeMs += dtMs;
    for (const motion of this.motions) {
      const elapsed = this.timeMs - motion.startMs;
      if (elapsed < 0) continue;
      const progress = motion.durationMs
        ? Math.min(1, elapsed / motion.durationMs)
        : 1;
      motion.update(progress);
      if (progress === 1) {
        this.motions.delete(motion);
        motion.complete();
      }
    }
  }

  clear(): void {
    this.motions.clear();
    this.timeMs = 0;
  }
}

export interface CanvasScaleTarget {
  timeline: SpringTimeline;
  scaleX: number;
  scaleY: number;
}

type ScaleTarget = Pick<
  Phaser.GameObjects.Sprite,
  "scene" | "scaleX" | "scaleY" | "setScale"
>;
type PickupSprite = Pick<
  Phaser.GameObjects.Sprite,
  "scene" | "x" | "y" | "setPosition"
>;

const springs = new WeakMap<
  ScaleTarget,
  { x: number; y: number; tween: Phaser.Tweens.Tween }
>();
const pickups = new WeakMap<PickupSprite, Phaser.Tweens.Tween>();
const canvasSprings = new WeakMap<
  CanvasScaleTarget,
  { x: number; y: number; stop: () => void }
>();
const HOP_FRACTION = 0.4;
const HOP_HEIGHT = 18;
const PICKUP_DURATION_MS = 360;

/** Remaining displacement of a damped spring, normalized to one tween. */
export function springDisplacement(progress: number): number {
  const t = Math.max(0, Math.min(1, progress));
  return t === 1
    ? 0
    : (1 - t) ** 2 * Math.exp(-3 * t) * Math.cos(Math.PI * 3 * t);
}

/** A short ground bounce followed by an accelerating flight to the destination. */
export function pickupArcAt(from: Point, to: Point, progress: number): Point {
  const t = Math.max(0, Math.min(1, progress));
  if (t === 1) return { x: to.x, y: to.y };
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const hopShare = Math.min(0.2, 14 / Math.max(1, Math.hypot(dx, dy)));
  const hopX = from.x + dx * hopShare;
  const hopY = from.y + dy * hopShare;
  if (t < HOP_FRACTION) {
    const hop = t / HOP_FRACTION;
    return {
      x: from.x + (hopX - from.x) * hop,
      y: from.y + (hopY - from.y) * hop - 4 * HOP_HEIGHT * hop * (1 - hop),
    };
  }
  const pull = ((t - HOP_FRACTION) / (1 - HOP_FRACTION)) ** 2;
  return { x: hopX + (to.x - hopX) * pull, y: hopY + (to.y - hopY) * pull };
}

/** Scale factors are relative to the current rest scale, including on retrigger. */
export function applySquashStretch(
  target: ScaleTarget,
  scaleX: number,
  scaleY: number,
  durationMs: number,
): Phaser.Tweens.Tween | undefined;
export function applySquashStretch(
  target: CanvasScaleTarget,
  scaleX: number,
  scaleY: number,
  durationMs: number,
): void;
export function applySquashStretch(
  target: ScaleTarget | CanvasScaleTarget,
  scaleX: number,
  scaleY: number,
  durationMs: number,
): Phaser.Tweens.Tween | undefined {
  if ("timeline" in target) {
    const active = canvasSprings.get(target);
    const x = active?.x ?? target.scaleX;
    const y = active?.y ?? target.scaleY;
    active?.stop();
    const update = (t: number) => {
      const offset = springDisplacement(t);
      target.scaleX = x * (1 + (scaleX - 1) * offset);
      target.scaleY = y * (1 + (scaleY - 1) * offset);
    };
    update(durationMs > 0 ? 0 : 1);
    if (durationMs <= 0) {
      canvasSprings.delete(target);
      return;
    }
    const stop = target.timeline.add(durationMs, 0, update, () =>
      canvasSprings.delete(target),
    );
    canvasSprings.set(target, { x, y, stop });
    return;
  }
  if (!target.scene) return;
  const active = springs.get(target);
  const x = active?.x ?? target.scaleX;
  const y = active?.y ?? target.scaleY;
  active?.tween.stop();
  if (durationMs <= 0) {
    target.setScale(x, y);
    return;
  }
  target.setScale(x * scaleX, y * scaleY);
  const restore = (): void => {
    springs.delete(target);
    if (target.scene) target.setScale(x, y);
  };
  const tween = target.scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: durationMs,
    onUpdate(tween) {
      if (!target.scene) {
        tween.stop();
        return;
      }
      const offset = springDisplacement(tween.getValue() ?? 0);
      target.setScale(
        x * (1 + (scaleX - 1) * offset),
        y * (1 + (scaleY - 1) * offset),
      );
    },
    onStop: restore,
    onComplete: restore,
  });
  springs.set(target, { x, y, tween });
  return tween;
}

export function createArcPickup(
  scene: Phaser.Scene,
  sprite: PickupSprite,
  targetPos: Point,
  onArrive: () => void,
): Phaser.Tweens.Tween | undefined;
export function createArcPickup(
  scene: SpringTimeline,
  sprite: Point,
  targetPos: Point | (() => Point),
  onArrive: () => void,
  timing?: { delayMs?: number; durationMs?: number },
): void;
export function createArcPickup(
  scene: Phaser.Scene | SpringTimeline,
  sprite: Point | PickupSprite,
  targetPos: Point | (() => Point),
  onArrive: () => void,
  timing: { delayMs?: number; durationMs?: number } = {},
): Phaser.Tweens.Tween | undefined {
  const from = { x: sprite.x, y: sprite.y };
  const destination =
    typeof targetPos === "function" ? targetPos : () => targetPos;
  if (scene instanceof SpringTimeline) {
    scene.add(
      timing.durationMs ?? PICKUP_DURATION_MS,
      timing.delayMs ?? 0,
      (t) => {
        Object.assign(sprite, pickupArcAt(from, destination(), t));
      },
      onArrive,
    );
    return;
  }
  if (!("scene" in sprite)) return;
  if (!sprite.scene) return;
  pickups.get(sprite)?.stop();
  const tween = scene.tweens.addCounter({
    from: 0,
    to: 1,
    duration: PICKUP_DURATION_MS,
    onUpdate(tween) {
      if (!sprite.scene) {
        tween.stop();
        return;
      }
      const { x, y } = pickupArcAt(from, destination(), tween.getValue() ?? 0);
      sprite.setPosition(x, y);
    },
    onStop: () => pickups.delete(sprite),
    onComplete: () => {
      pickups.delete(sprite);
      if (!sprite.scene) return;
      const { x, y } = destination();
      sprite.setPosition(x, y);
      onArrive();
    },
  });
  pickups.set(sprite, tween);
  return tween;
}
