import { birdEcology, birdForm } from "@/timeline/projections/birdEcology";
import type { Ecology } from "@/timeline/projections/futureEcology";

export const postures = ["perched", "low", "high"] as const;
export type Posture = (typeof postures)[number];
type Point = Readonly<{ x: number; y: number }>;

export const perches = [
  { x: 32, y: 76 },
  { x: 56, y: 64 },
] as const;
const heights = { perched: perches[0].y, low: 48, high: 18 };
const stops = {
  ridge: [76, 48],
  grove: [130, 24],
  edge: [130, 76],
  valley: [184, 48],
} as const;

// Keep the entire silhouette inside the 240 x 108 view, including wing tips.
function bound(value: number, limit: number) {
  return Number.isFinite(value)
    ? Math.max(10, Math.min(limit - 10, value))
    : 10;
}

export function locateBird(posture: Posture, target: Point) {
  // Test the original coordinates. Clipping never grants a landing.
  const perch =
    posture === "perched"
      ? perches.find(({ x, y }) => Math.hypot(x - target.x, y - target.y) <= 4)
      : undefined;
  return {
    x: perch?.x ?? bound(target.x, 240),
    y: perch?.y ?? bound(target.y, 108),
    snapped: !!perch,
  };
}

export function birdCanopy(
  flags: { readonly bird: boolean },
  snapshot: Ecology,
  posture: Posture = "perched",
) {
  const view = birdEcology(flags, snapshot);
  if (!view || birdForm.physicsLayer !== "air") return null;
  const route = view.migrationPath;
  const via = route[1];
  return {
    position: locateBird(posture, { x: perches[0].x, y: heights[posture] }),
    route,
    points: route.map((stop) => stops[stop].join(",")).join(" "),
    flock: via === "valley" ? [130, 48] : stops[via],
    landmarks: view.visibleLandmarks,
    // A schematic strip, not a second spatial simulation.
    crowns:
      via === "grove"
        ? [82, 98, 114, 130, 146, 162, 178]
        : via === "edge"
          ? [82, 98, 162, 178]
          : [],
  } as const;
}
