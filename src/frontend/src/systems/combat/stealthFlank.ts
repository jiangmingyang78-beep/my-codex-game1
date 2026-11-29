import { hashString } from "@/core/rng";

type Vector = { x: number; y: number };
export interface TorchBand {
  near: number;
  far: number;
}

export function flankSide(id: string | number): -1 | 1 {
  const value = String(id);
  const last = value.charCodeAt(value.length - 1) - 48;
  const parity = last >= 0 && last <= 9 ? last : hashString(value);
  return parity % 2 === 0 ? -1 : 1;
}

export function rotateSteering({ x, y }: Vector, angle: number): Vector {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return { x: x * cos - y * sin, y: x * sin + y * cos };
}

/** Preserve speed and forward progress while a pack approaches on both wings. */
export function flankDisplacement(
  toward: Vector,
  id: string | number,
  pack: number,
  peak = false,
): Vector {
  if (pack < 2) return toward;
  return rotateSteering(toward, flankSide(id) * (peak ? 0.62 : 0.42));
}

export function torchBand(radius: number): TorchBand {
  return { near: radius * 0.95, far: radius * 1.15 };
}

/** Signed radial step. Inside the band, the ranged attacker holds position. */
export function edgeDisplacement(
  toHero: Vector,
  band: TorchBand,
  maxStep: number,
  id: string | number,
  distance = Math.hypot(toHero.x, toHero.y),
): Vector {
  if (!distance)
    return { x: flankSide(id) * Math.min(band.near, maxStep), y: 0 };
  const inset = (band.far - band.near) * 0.15;
  const desired =
    distance > band.far
      ? distance - band.far + inset
      : distance < band.near
        ? distance - band.near - inset
        : 0;
  const scale = Math.max(-maxStep, Math.min(maxStep, desired)) / distance;
  return { x: toHero.x * scale, y: toHero.y * scale };
}

export function smoothSteering(
  previous: Vector,
  desired: Vector,
  sec: number,
  out: Vector = { x: 0, y: 0 },
): Vector {
  const blend = 1 - Math.exp(-14 * sec);
  out.x = previous.x + (desired.x - previous.x) * blend;
  out.y = previous.y + (desired.y - previous.y) * blend;
  return out;
}
