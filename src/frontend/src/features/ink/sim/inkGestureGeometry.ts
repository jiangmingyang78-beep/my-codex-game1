import type { InkTile } from "@/core/inkGestureCommand";

export function limitInkTarget(
  origin: InkTile,
  target: InkTile,
  reach: number,
): InkTile {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const length = Math.hypot(dx, dy);
  if (length <= reach) return target;
  const x = dx * (reach / length);
  const y = dy * (reach / length);
  const roundedX = Math.round(x);
  const roundedY = Math.round(y);
  return Math.hypot(roundedX, roundedY) <= reach
    ? { x: origin.x + roundedX, y: origin.y + roundedY }
    : { x: origin.x + Math.trunc(x), y: origin.y + Math.trunc(y) };
}

/** Integer traversal with stable tie breaking in the direction of the stroke. */
export function* inkLine(start: InkTile, end: InkTile): Iterable<InkTile> {
  let { x, y } = start;
  const dx = Math.abs(end.x - x);
  const dy = -Math.abs(end.y - y);
  const sx = Math.sign(end.x - x);
  const sy = Math.sign(end.y - y);
  let error = dx + dy;
  while (true) {
    yield { x, y };
    if (x === end.x && y === end.y) return;
    const twice = 2 * error;
    if (twice >= dy) {
      error += dy;
      x += sx;
    }
    if (twice <= dx) {
      error += dx;
      y += sy;
    }
  }
}

export function inkLineContact(start: InkTile, end: InkTile, point: InkTile) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const t = Math.max(
    0,
    Math.min(
      1,
      ((point.x - start.x) * dx + (point.y - start.y) * dy) /
        (dx * dx + dy * dy || 1),
    ),
  );
  const x = point.x - (start.x + dx * t);
  const y = point.y - (start.y + dy * t);
  return { x, y, distance: Math.hypot(x, y) };
}

export function nudgeInkTarget(
  enemy: InkTile & {
    knockbackVx?: number;
    knockbackVy?: number;
    knockbackTimer?: number;
  },
  origin: InkTile,
  speed: number,
): void {
  const dx = enemy.x - origin.x;
  const dy = enemy.y - origin.y;
  const length = Math.hypot(dx, dy);
  enemy.knockbackVx = length ? (dx / length) * speed : speed;
  enemy.knockbackVy = length ? (dy / length) * speed : 0;
  enemy.knockbackTimer = 0.18;
}
