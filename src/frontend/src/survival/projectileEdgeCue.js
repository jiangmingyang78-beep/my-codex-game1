import { clamp } from "./config.js";

const edgeCueEnemy = "ember_wisp";

function entryClock(position, speed, extent) {
  if (!speed)
    return position >= 0 && position < extent
      ? [Number.NEGATIVE_INFINITY, Number.POSITIVE_INFINITY]
      : null;
  const t0 = -position / speed;
  const t1 = (extent - position) / speed;
  return [Math.min(t0, t1), Math.max(t0, t1)];
}

function entryPoint(
  source,
  dx,
  dy,
  life,
  speed,
  camera,
  width,
  height,
  clearPath,
) {
  const x = source.x - camera.x;
  const y = source.y - camera.y;
  if (x >= 0 && x < width && y >= 0 && y < height) return null;
  const length = speed === null ? 1 : Math.hypot(dx, dy);
  if (!(length > 0)) return null;
  const vx = speed === null ? dx : (dx / length) * speed;
  const vy = speed === null ? dy : (dy / length) * speed;
  const h = entryClock(x, vx, width);
  const v = entryClock(y, vy, height);
  if (!h || !v) return null;
  const t = Math.max(0, h[0], v[0]);
  if (t >= Math.min(life, h[1], v[1])) return null;
  const wx = source.x + t * vx;
  const wy = source.y + t * vy;
  if (!clearPath(source, { x: wx, y: wy })) return null;
  return {
    x: Math.round(clamp(wx - camera.x, 7, width - 8)),
    y: Math.round(clamp(wy - camera.y, 7, height - 8)),
  };
}

export function drawProjectileEdgeCues({
  ctx,
  canvas,
  enemies,
  enemyProjectiles,
  camera,
  clearPath,
}) {
  const { width, height } = canvas;
  let entries;
  const add = (source, dx, dy, life, speed) => {
    const point = entryPoint(
      source,
      dx,
      dy,
      life,
      speed,
      camera,
      width,
      height,
      clearPath,
    );
    if (!point) return;
    entries ??= new Map();
    entries.set(point.y * width + point.x, point);
  };
  for (const e of enemies) {
    if (
      e._def?.id !== edgeCueEnemy ||
      e.hp <= 0 ||
      e.phase !== "windup" ||
      !(e.phaseSec > 0) ||
      e.aimX === undefined ||
      e.aimY === undefined
    )
      continue;
    const dx = e.aimX - e.x;
    const dy = e.aimY - e.y;
    add(e, dx, dy, 2, e._def.attack.projectileSpeedPxPerSec);
  }
  for (const shot of enemyProjectiles) {
    if (shot.sourceId === edgeCueEnemy && shot.life > 0)
      add(shot, shot.vx, shot.vy, shot.life, null);
  }
  if (!entries) return;
  for (const { x, y } of entries.values()) {
    ctx.fillStyle = "#202331";
    ctx.fillRect(x - 5, y - 5, 11, 11);
    ctx.fillStyle = "#ffd391";
    ctx.fillRect(x - 4, y - 4, 1, 9);
    ctx.fillRect(x + 4, y - 4, 1, 9);
    ctx.fillRect(x, y - 3, 1, 4);
    ctx.fillRect(x, y + 2, 1, 1);
  }
}
