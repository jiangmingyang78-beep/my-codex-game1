export const HERO_RADIUS = 5;
export const ENEMY_RADIUS = 6;

/** Angle in degrees between a direction vector (dirX, dirY) and the vector (tx, ty). */
export function angleBetweenDeg(
  dirX: number,
  dirY: number,
  tx: number,
  ty: number,
): number {
  const dl = Math.hypot(dirX, dirY);
  const tl = Math.hypot(tx, ty);
  if (dl === 0 || tl === 0) return 0;
  const cos = (dirX * tx + dirY * ty) / (dl * tl);
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
}

/** True when target (tx, ty) lies inside a cone from (ox, oy) facing (dirX, dirY). */
export function inCone(
  ox: number,
  oy: number,
  dirX: number,
  dirY: number,
  tx: number,
  ty: number,
  rangePx: number,
  arcDegrees: number,
  targetRadius: number,
): boolean {
  const dx = tx - ox;
  const dy = ty - oy;
  const reach = rangePx + targetRadius;
  if (Math.abs(dx) > reach || Math.abs(dy) > reach) return false;
  const dist = Math.hypot(dx, dy);
  if (dist > reach) return false;
  if (dist <= targetRadius) return true;
  const facingLength = Math.hypot(dirX, dirY);
  if (facingLength === 0 || dist === 0) return 0 <= arcDegrees / 2;
  const cos = (dirX * dx + dirY * dy) / (facingLength * dist);
  return (
    (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI <=
    arcDegrees / 2
  );
}

/** Safe unit vector normalization; returns fallback direction on zero-length inputs. */
export function safeUnit(
  dx: number,
  dy: number,
  fallbackX = 1,
  fallbackY = 0,
  out = { x: 0, y: 0 },
): { x: number; y: number } {
  const len = Math.hypot(dx, dy);
  out.x = len > 1e-6 ? dx / len : fallbackX;
  out.y = len > 1e-6 ? dy / len : fallbackY;
  return out;
}

/** Clamped [0, 1] ratio that safely returns 0 when max <= 0. */
export function ratio01(value: number, max: number): number {
  return max > 1e-6 ? Math.max(0, Math.min(1, value / max)) : 0;
}
