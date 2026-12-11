import type { GameData } from "./dataTypes";
import { EVT } from "./events";
import type { InkGesture } from "./inkGestureCommand";
import type { GameEvent } from "./types";

/** Shape accepted by createEffects(...).emit(). x and y are always finite. */
export interface VfxEvent {
  type:
    | "combat.hit"
    | "resource.collected"
    | "camp.lit"
    | "camp.ember"
    | "element.steam";
  x: number;
  y: number;
  payload: Record<string, unknown>;
}

export function elementMark(e: GameEvent) {
  if (e.type !== "element.changed" || e.x === null || e.y === null) return null;
  const surface = e.payload.surface;
  if (
    surface !== "burning" &&
    surface !== "scorched" &&
    surface !== "frost" &&
    surface !== "melted" &&
    surface !== "clear"
  )
    return null;
  return { x: e.x, y: e.y, surface };
}
const FORWARDED = new Set([
  "element.steam",
  "combat.hit",
  "resource.collected",
  "camp.lit",
  "camp.ember",
]);

const SPECIAL_HITS: Record<string, VfxEvent["payload"]> = {
  "enemy.telegraph": { kind: "guard", color: "#ff9a70" },
  [EVT.enemyAoeDetonated]: { kind: "boss", color: "#ff7968" },
  [EVT.enemyPhaseChanged]: { kind: "boss", color: "#bba4ff" },
  [EVT.blocked]: { kind: "guard", color: "#a6d6ee" },
};

const chemistryPresentation = {
  "element.cue.steam_burst": { sound: "chemistrySteam", color: "#dfebe4" },
  "element.cue.flash_freeze": { sound: "materialIce", color: "#b6edff" },
  "element.cue.shatter": { sound: "materialIce", color: "#91cbf0" },
  "element.cue.polarity_shatter": { sound: "materialIce", color: "#f5f4e6" },
  "element.cue.crystal_form": { sound: "materialCrystal", color: "#62cbd3" },
  "element.cue.crystal_break": { sound: "materialCrystal", color: "#aee6e8" },
} as const;

export function chemistryVisual(event: GameEvent) {
  if (!Object.hasOwn(chemistryPresentation, event.type)) return;
  return chemistryPresentation[
    event.type as keyof typeof chemistryPresentation
  ];
}

/**
 * Maps a GameEvent to the VFX emit input. Returns null for events the VFX layer does not
 * draw and for events without a finite position (VFX throws on non-finite coordinates).
 * `camp.upgraded` is shown as a camp ignition burst.
 */
export function toVfxEvent(event: GameEvent): VfxEvent | null {
  const { x, y } = event;
  if (x === null || y === null || !Number.isFinite(x) || !Number.isFinite(y))
    return null;
  const chemical = chemistryVisual(event);
  if (chemical) {
    if (event.type === "element.cue.steam_burst")
      return {
        type: "element.steam",
        x,
        y,
        payload: {
          count: 4,
          color: event.payload.stage === 4 ? "#f5f1df" : chemical.color,
        },
      };
    if (event.type === "element.cue.crystal_break") {
      const { towardX, towardY } = event.payload;
      const dx = typeof towardX === "number" ? towardX - x : 0;
      const dy = typeof towardY === "number" ? towardY - y : 0;
      const length = Math.hypot(dx, dy) || 1;
      return {
        type: "resource.collected",
        x,
        y,
        payload: {
          material: "dust",
          color: chemical.color,
          count: 6,
          dx: dx / length,
          dy: dy / length,
        },
      };
    }
    if (event.type === "element.cue.crystal_form")
      return {
        type: "camp.ember",
        x,
        y,
        payload: { color: chemical.color, count: 5 },
      };
    return {
      type: "combat.hit",
      x,
      y,
      payload: { color: chemical.color, kind: "blast" },
    };
  }
  if (event.type === "camp.upgraded")
    return { type: "camp.lit", x, y, payload: { count: 12 } };
  if (event.type === EVT.tensionReward)
    return {
      type: EVT.campEmber,
      x,
      y,
      payload: { count: 18, color: "#ffd181" },
    };
  if (Object.hasOwn(SPECIAL_HITS, event.type))
    return {
      type: EVT.hit,
      x,
      y,
      payload: { ...event.payload, ...SPECIAL_HITS[event.type] },
    };
  if (!FORWARDED.has(event.type)) return null;
  return { type: event.type as VfxEvent["type"], x, y, payload: event.payload };
}

/**
 * Particle budget for the VFX layer. Uses limits.maxParticles, or
 * limits.reducedMotionMaxParticles when reduced motion is on.
 */
export function particleBudget(data: GameData, reducedMotion: boolean): number {
  const { limits } = data.balance;
  return reducedMotion
    ? Math.min(limits.reducedMotionMaxParticles, limits.maxParticles)
    : limits.maxParticles;
}

export const INK_COMBAT_VFX = [
  "ink.cue.absorb",
  "ink.cue.polarity_break",
  "ink.cue.tri_chain",
  "ink.cue.perfect_invert",
] as const;

export function inkCombatVfx(event: GameEvent) {
  const { x, y, type, payload } = event;
  if (x === null || y === null || !Number.isFinite(x) || !Number.isFinite(y))
    return null;
  const cue = INK_COMBAT_VFX.find((candidate) => candidate === type);
  if (!cue) return null;
  return { cue, x, y, payload };
}

export const INK_GESTURE_CUE = "Cue.Ink.Gesture";

export function inkGestureVisual(event: GameEvent) {
  const { x, y, payload } = event;
  const { gesture, endX, endY, radius } = payload;
  if (
    event.type !== INK_GESTURE_CUE ||
    x === null ||
    y === null ||
    (gesture !== "slash" && gesture !== "circle" && gesture !== "seal") ||
    typeof endX !== "number" ||
    typeof endY !== "number" ||
    typeof radius !== "number"
  )
    return;
  return { gesture: gesture as InkGesture, x, y, endX, endY, radius };
}

export const DIRECTOR_CUES = [
  "director.cue.dark_footstep",
  "director.cue.twig_snap",
] as const;

export function directorVisual(event: GameEvent) {
  const { angle, distance, intensity } = event.payload;
  const kind = DIRECTOR_CUES.find((cue) => cue === event.type);
  if (
    !kind ||
    typeof angle !== "number" ||
    typeof distance !== "number" ||
    typeof intensity !== "number"
  )
    return;
  return { kind, angle, distance, intensity };
}
