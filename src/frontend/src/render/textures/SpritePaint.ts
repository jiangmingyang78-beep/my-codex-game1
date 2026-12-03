import { associate } from "../lighting/NormalSurface";
import { normals } from "./NormalMapBaker";
import type { Material } from "./PaletteSystem";
import type { Surface } from "./PixelDrawPrimitives";
export function hash(id: string) {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
export function oval(
  s: Surface,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  m: Material,
  level = 3,
  alpha = 255,
) {
  for (let y = -ry; y <= ry; y++)
    for (let x = -rx; x <= rx; x++) {
      const d = (x * x) / (rx * rx) + (y * y) / (ry * ry);
      if (d <= 1)
        s.dot(
          cx + x,
          cy + y,
          m,
          d > 0.82
            ? 0
            : Math.min(
                5,
                Math.max(
                  1,
                  level + (x + y < -rx / 2 ? 1 : x + y > rx / 2 ? -1 : 0),
                ),
              ),
          alpha,
        );
    }
}
export function line(
  s: Surface,
  x: number,
  y: number,
  dx: number,
  dy: number,
  m: Material,
  l: number,
) {
  const n = Math.max(1, Math.abs(dx), Math.abs(dy));
  for (let i = 0; i <= n; i++)
    s.dot(x + Math.round((dx * i) / n), y + Math.round((dy * i) / n), m, l);
}
export function stamp(
  s: Surface,
  pattern: string,
  m: Material,
  x: number,
  y: number,
  scale = 1,
  flip = false,
) {
  const rows = pattern.trim().split(/\s+/);
  const w = Math.max(...rows.map((r) => r.length));
  rows.forEach((r, j) =>
    Array.from(r).forEach((c, i) => {
      if (c === ".") return;
      const level = "oOe".includes(c)
        ? 0
        : "hHlLEx".includes(c)
          ? 5
          : "dDkn".includes(c)
            ? 1
            : "sfc".includes(c)
              ? 4
              : "ab".includes(c)
                ? 2
                : 3;
      const material = "fse".includes(c) ? "wood" : c === "E" ? "fire" : m;
      for (let b = 0; b < scale; b++)
        for (let a = 0; a < scale; a++)
          s.dot(
            x + (flip ? w - 1 - i : i) * scale + a,
            y + j * scale + b,
            material,
            level,
          );
    }),
  );
}
function canvas(img: ImageData) {
  const c = document.createElement("canvas");
  c.width = img.width;
  c.height = img.height;
  c.getContext("2d")!.putImageData(img, 0, 0);
  return c;
}
export function finish(s: Surface, hit = false) {
  const normal = canvas(normals(s.image, false));
  if (hit)
    for (let i = 0; i < s.image.data.length; i += 4)
      if (s.image.data[i + 3] > 120) s.image.data.set([244, 235, 203], i);
  const image = canvas(s.image);
  associate(image, normal);
  return { image, _n: normal, anchorX: 0, anchorY: 0 };
}
export type Sprite = ReturnType<typeof finish>;
export function cached<T>(limit: number) {
  const map = new Map<string, T>();
  return (key: string, make: () => T) => {
    let v = map.get(key);
    if (v !== undefined) return v;
    if (map.size >= limit) map.delete(map.keys().next().value!);
    v = make();
    map.set(key, v);
    return v;
  };
}
