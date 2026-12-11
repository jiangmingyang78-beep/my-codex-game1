import type { InkGesture, InkTile } from "@/core/inkGestureCommand";
import { inkGestureTemplates } from "./inkGestureTemplates";

const N = 32;

export interface InkStrokePoint extends InkTile {
  world: InkTile;
  time?: number;
}

type StrokeResult = {
  gesture: InkGesture | "fallback";
  score: number;
  startWorld: InkTile;
  endWorld: InkTile;
  centroidWorld: InkTile;
};

function mean(points: readonly InkTile[]): InkTile {
  let x = 0;
  let y = 0;
  for (const point of points) {
    x += point.x;
    y += point.y;
  }
  return { x: x / points.length, y: y / points.length };
}

function resample(points: readonly InkStrokePoint[]) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) {
    lengths[i] =
      lengths[i - 1] +
      Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  }
  const length = lengths[lengths.length - 1];
  if (!(length > 0)) return { length: 0, points: [] };
  let segment = 1;
  const sampled = Array.from({ length: N }, (_, i) => {
    const distance = (length * i) / (N - 1);
    while (segment < lengths.length - 1 && lengths[segment] <= distance)
      segment++;
    const a = points[segment - 1];
    const b = points[segment];
    const t =
      (distance - lengths[segment - 1]) /
      (lengths[segment] - lengths[segment - 1] || 1);
    const mix = (a: number, b: number) => a + (b - a) * t;
    return {
      x: mix(a.x, b.x),
      y: mix(a.y, b.y),
      world: { x: mix(a.world.x, b.world.x), y: mix(a.world.y, b.world.y) },
    };
  });
  return { length, points: sampled };
}

function normalize(points: readonly InkTile[]): InkTile[] {
  const center = mean(points);
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const scale = Math.max(
    Math.max(...xs) - Math.min(...xs),
    Math.max(...ys) - Math.min(...ys),
  );
  return points.map((p) => ({
    x: (p.x - center.x) / scale,
    y: (p.y - center.y) / scale,
  }));
}

const templates = inkGestureTemplates.map(({ gesture, coordinates }) => ({
  gesture,
  cloud: normalize(
    resample(coordinates.map(([x, y]) => ({ x, y, world: { x, y } }))).points,
  ),
}));

const squareDistance = (a: InkTile, b: InkTile) =>
  (a.x - b.x) ** 2 + (a.y - b.y) ** 2;

// Nearest-neighbor sum is a lower bound on every one-to-one greedy alignment.
function cloudMatch(a: InkTile[], b: InkTile[], ceiling: number): number {
  let best = ceiling;
  let bound = 0;
  for (const point of a) {
    let nearest = Number.POSITIVE_INFINITY;
    for (const other of b)
      nearest = Math.min(nearest, squareDistance(point, other));
    bound += nearest;
    if (bound >= best) return best;
  }
  for (let offset = 0; offset < N; offset += 5) {
    let matched = 0;
    let sum = 0;
    for (let i = 0; i < N && sum < best; i++) {
      const point = a[(offset + i) % N];
      let nearest = Number.POSITIVE_INFINITY;
      let index = 0;
      for (let j = 0; j < N; j++) {
        if ((matched & (1 << j)) !== 0) continue;
        const distance = squareDistance(point, b[j]);
        if (distance < nearest) {
          nearest = distance;
          index = j;
        }
      }
      matched |= 1 << index;
      sum += nearest;
    }
    best = Math.min(sum, best);
  }
  return best;
}

export function recognizeInkGesture(
  stroke: readonly InkStrokePoint[],
  minScore: number,
  minStrokePx: number,
): StrokeResult {
  const start = stroke[0];
  const end = stroke.at(-1);
  const sampled = resample(stroke);
  const result: StrokeResult = {
    gesture: "fallback",
    score: 0,
    startWorld: start?.world ?? { x: 0, y: 0 },
    endWorld: end?.world ?? { x: 0, y: 0 },
    centroidWorld: sampled.points.length
      ? mean(sampled.points.map((p) => p.world))
      : (start?.world ?? { x: 0, y: 0 }),
  };
  if (!start || !end || sampled.length < minStrokePx) return result;
  const chord = Math.sqrt(squareDistance(start, end)) / sampled.length;
  const cloud = normalize(sampled.points);
  let turn = 0;
  let signed = 0;
  for (let i = 3; i < N - 3; i += 3) {
    const a = cloud[i - 3];
    const b = cloud[i];
    const c = cloud[i + 3];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const ux = c.x - b.x;
    const uy = c.y - b.y;
    const angle = Math.atan2(dx * uy - dy * ux, dx * ux + dy * uy);
    turn += Math.abs(angle);
    signed += angle;
  }
  let best = Number.POSITIVE_INFINITY;
  for (const { gesture, cloud: templateCloud } of templates) {
    if (gesture === "slash" && chord < 0.87) continue;
    if (
      gesture === "circle" &&
      (chord > 0.17 || turn > 7.5 || Math.abs(signed) < 3.55)
    )
      continue;
    if (gesture === "seal" && (chord > 0.89 || turn > 7.3)) continue;
    const distance = cloudMatch(
      templateCloud,
      cloud,
      cloudMatch(cloud, templateCloud, best),
    );
    if (distance >= best) continue;
    best = distance;
    result.score = Math.max(0, 1 - 2 * Math.sqrt(best / N));
    result.gesture = result.score >= minScore ? gesture : "fallback";
  }
  return result;
}
