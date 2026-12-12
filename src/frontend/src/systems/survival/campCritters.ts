import { seededValue } from "./survivalNoise";

type Point = { x: number; y: number };
type Bounds = { minX: number; maxX: number; minY: number; maxY: number };
type Ring = { center: Point; radius: number; bounds: Bounds };
export type CampCritter = Point & {
  kind: "fox" | "squirrel";
  vx: number;
  vy: number;
  hop: number;
  rejoining?: boolean;
};

export type CampCritterSteering = { worker: number; waypoint: Point };

const hopSec = 0.34;
const choreSpeed = 48;
const clamp = (n: number, min: number, max: number) =>
  Math.min(max, Math.max(min, n));
const unit = (x: number, y: number, angle: number, d = Math.hypot(x, y)) => {
  return d > 0.001
    ? { x: x / d, y: y / d }
    : { x: Math.cos(angle), y: Math.sin(angle) };
};

function boundedRingPoint(
  center: Point,
  bounds: Bounds,
  dirX: number,
  dirY: number,
  distance: number,
): Point {
  return {
    x: clamp(center.x + dirX * distance, bounds.minX, bounds.maxX),
    y: clamp(center.y + dirY * distance, bounds.minY, bounds.maxY),
  };
}

function boundToRing(
  at: Point,
  { center, radius, bounds }: Ring,
  angle: number,
) {
  const x = at.x - center.x;
  const y = at.y - center.y;
  const min = radius * 0.5;
  const distance = Math.hypot(x, y);
  const d = clamp(distance, min, radius + 18);
  const nX = distance > 0.001 ? x / distance : Math.cos(angle);
  const nY = distance > 0.001 ? y / distance : Math.sin(angle);
  const next = boundedRingPoint(center, bounds, nX, nY, d);
  if (Math.hypot(next.x - center.x, next.y - center.y) >= min - 0.001)
    return next;
  // Recover inward if the map boundary trims the inner ring.
  const inwardX = (bounds.minX + bounds.maxX) / 2 - center.x;
  const inwardY = (bounds.minY + bounds.maxY) / 2 - center.y;
  const inward = Math.hypot(inwardX, inwardY);
  return boundedRingPoint(
    center,
    bounds,
    inward > 0.001 ? inwardX / inward : Math.cos(angle),
    inward > 0.001 ? inwardY / inward : Math.sin(angle),
    min,
  );
}

export function createCampCritters(seed: number, ring: Ring): CampCritter[] {
  const count = seededValue(seed, 0, 0, 79) < 0.55 ? 2 : 3;
  const offset = seededValue(seed, 0, 0, 80) * Math.PI * 2;
  return Array.from({ length: count }, (_, i) => {
    const angle = offset + (i / count) * Math.PI * 2;
    const at = {
      x: ring.center.x + Math.cos(angle) * ring.radius,
      y: ring.center.y + Math.sin(angle) * ring.radius,
    };
    return {
      ...boundToRing(at, ring, angle),
      kind: i % 2 ? "squirrel" : "fox",
      vx: 0,
      vy: 0,
      hop: 0,
    };
  });
}

function stepToward(a: CampCritter, to: Point, dt: number): CampCritter {
  const dx = to.x - a.x;
  const dy = to.y - a.y;
  const distance = Math.hypot(dx, dy);
  const scale = distance ? Math.min(1, (choreSpeed * dt) / distance) : 0;
  return {
    kind: a.kind,
    x: a.x + dx * scale,
    y: a.y + dy * scale,
    vx: scale ? (dx * scale) / dt : 0,
    vy: scale ? (dy * scale) / dt : 0,
    hop: Math.max(0, a.hop - dt),
    rejoining: true,
  };
}

export function stepCampCritters(
  flock: readonly CampCritter[],
  dt: number,
  ring: Ring,
  player: Point,
  speed: number,
  steer?: CampCritterSteering,
  out: CampCritter[] = [],
) {
  out.length = flock.length;
  for (let i = 0; i < flock.length; i++) {
    const a = flock[i];
    if (steer?.worker === i) {
      out[i] = stepToward(a, steer.waypoint, dt);
      continue;
    }
    const angle = i * 2.4;
    if (a.rejoining) {
      const landing = boundToRing(a, ring, angle);
      if (Math.hypot(landing.x - a.x, landing.y - a.y) > 0.1) {
        out[i] = stepToward(a, landing, dt);
        continue;
      }
    }
    const dx = a.x - ring.center.x;
    const dy = a.y - ring.center.y;
    const distanceFromCenter = Math.hypot(dx, dy);
    const outward = unit(dx, dy, angle, distanceFromCenter);
    const radial = (ring.radius - distanceFromCenter) * 2.5;
    let vx = outward.x * radial - outward.y * 9;
    let vy = outward.y * radial + outward.x * 9;
    for (const b of flock) {
      if (a === b) continue;
      const x = a.x - b.x;
      const y = a.y - b.y;
      if (
        (Math.abs(x) >= 14 && !Number.isNaN(y)) ||
        (Math.abs(y) >= 14 && !Number.isNaN(x))
      )
        continue;
      const d = Math.hypot(x, y);
      if (d >= 14) continue;
      const away = unit(x, y, angle, d);
      vx += away.x * (14 - d) * 3;
      vy += away.y * (14 - d) * 3;
    }
    const px = a.x - player.x;
    const py = a.y - player.y;
    const distance = Math.hypot(px, py);
    const awayX = distance > 0.001 ? px / distance : Math.cos(angle);
    const awayY = distance > 0.001 ? py / distance : Math.sin(angle);
    const startled = speed >= 55 && distance < 29;
    const curious =
      speed < 3 && distance > 11 && distance < Math.max(48, ring.radius + 8);
    const react = startled ? 74 : curious ? -29 : 0;
    vx += awayX * react;
    vy += awayY * react;
    const blend = Math.min(1, dt * (startled ? 16 : 7));
    vx = a.vx + (vx - a.vx) * blend;
    vy = a.vy + (vy - a.vy) * blend;
    const limit = Math.max(1, Math.hypot(vx, vy) / (startled ? 66 : 30));
    vx /= limit;
    vy /= limit;
    const at = { x: a.x + vx * dt, y: a.y + vy * dt };
    const hop = startled && a.hop <= 0 ? hopSec : Math.max(0, a.hop - dt);
    out[i] = { kind: a.kind, ...boundToRing(at, ring, angle), vx, vy, hop };
  }
  return out;
}

export function critterHopHeight(hop: number) {
  const t = hop / hopSec;
  return 24 * t * (1 - t);
}

export function campCritterGift(seed: number, slot: number) {
  if (seededValue(seed, slot, 0, 81) >= 0.14) return null;
  return seededValue(seed, slot, 0, 82) < 0.5 ? "wood" : "berry";
}
