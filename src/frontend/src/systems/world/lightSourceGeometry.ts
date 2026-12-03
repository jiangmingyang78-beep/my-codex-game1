export interface LightSource {
  id: string;
  x: number;
  y: number;
  radius: number;
}

export function validLight(
  source: LightSource,
  requirePositiveRadius: boolean,
): boolean {
  return (
    (!requirePositiveRadius || source.radius > 0) &&
    Number.isFinite(source.radius) &&
    Number.isFinite(source.x) &&
    Number.isFinite(source.y)
  );
}

export function sameLight(a: LightSource, b: LightSource): boolean {
  return a.x === b.x && a.y === b.y && a.radius === b.radius;
}
