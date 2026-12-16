import { freshForest, height, width } from "../sim/state";
import { homeTrail, isWater, tileKey } from "../sim/terrain";
import { makeRect, rand, tileSize } from "./pixelArt";

const palettes = {
  pine: ["#252e31", "#314237", "#3b5340", "#55734b", "#789555"],
  gold: ["#34362c", "#465038", "#666c45", "#8b8e56", "#aa9f60"],
};

export function drawGround(canvas: HTMLCanvasElement) {
  const rect = makeRect(canvas.getContext("2d")!);
  const preview = freshForest();
  const trail = new Set(
    (["short", "long"] as const)
      .flatMap((kind) => homeTrail(preview, kind) ?? [])
      .map(tileKey),
  );
  const inPath = (x: number, y: number) =>
    trail.has(y * width + x) || (y === 12 && x > 11 && x < 17);
  const noiseWidth = 55;
  const noiseHeight = 48;
  const noiseColumns = Math.ceil((width * tileSize) / noiseWidth) + 1;
  const noiseRows = Math.ceil((height * tileSize) / noiseHeight) + 1;
  const noise = Array.from({ length: noiseRows }, (_, y) =>
    Array.from({ length: noiseColumns }, (_, x) => rand(x, y, 11)),
  );
  const groundNoise = (x: number, y: number) => {
    const xx = Math.floor(x / noiseWidth);
    const yy = Math.floor(y / noiseHeight);
    const sx = x / noiseWidth - xx;
    const sy = y / noiseHeight - yy;
    const row = noise[yy];
    const next = noise[yy + 1];
    const top = row[xx] * (1 - sx) + row[xx + 1] * sx;
    const bottom = next[xx] * (1 - sx) + next[xx + 1] * sx;
    return top * (1 - sy) + bottom * sy;
  };
  const dots = ["#657650", "#95a365", "#ad9d64"];

  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const X = x * tileSize;
      const Y = y * tileSize;
      const water = isWater(x, y);
      const north =
        y < 9 + Math.sin(x * 0.38) * 1.5 && x > 8 + Math.cos(y) * 1.5;
      const set = north ? palettes.pine : palettes.gold;
      rect(water ? "#274845" : set[2], X, Y, tileSize, tileSize);
      if (water) {
        if (!isWater(x - 1, y)) {
          rect("#2e3d34", X, Y, 2, 16);
          rect("#52634a", X + 2, Y, 1, 16);
          if (rand(x, y, 3) > 0.55) rect("#809067", X + 1, Y + 3, 1, 6);
        }
        for (let i = 0; i < 4; i++) {
          const ox = Math.floor(rand(x, y, i + 10) * 11);
          const oy = Math.floor(rand(x, y, i + 22) * 15);
          rect(i === 1 ? "#4c7770" : "#38615a", X + ox, Y + oy, 3 + (i % 2), 1);
        }
        continue;
      }
      for (let dy = 0; dy < 16; dy += 4)
        for (let dx = 0; dx < 16; dx += 4) {
          const v = groundNoise(X + dx, Y + dy);
          rect(set[v < 0.36 ? 1 : v < 0.64 ? 2 : 3], X + dx, Y + dy, 4, 4);
        }
      if (inPath(x, y)) {
        const west = inPath(x - 1, y);
        const east = inPath(x + 1, y);
        const northPath = inPath(x, y - 1);
        const south = inPath(x, y + 1);
        const X0 = west ? 0 : 3;
        const X1 = east ? 16 : 13;
        const Y0 = northPath ? 0 : 3;
        const Y1 = south ? 16 : 13;
        rect("#655e42", X + X0, Y + 5, X1 - X0, 6);
        rect("#655e42", X + 5, Y + Y0, 6, Y1 - Y0);
        rect(
          "#827550",
          X + (west ? 0 : 5),
          Y + 7,
          (east ? 16 : 11) - (west ? 0 : 5),
          2,
        );
        rect(
          "#827550",
          X + 7,
          Y + (northPath ? 0 : 5),
          2,
          (south ? 16 : 11) - (northPath ? 0 : 5),
        );
      }
      for (let i = 0; i < 6; i++) {
        const ox = 1 + Math.floor(rand(x, y, i + 60) * 13);
        const oy = 1 + Math.floor(rand(x, y, i + 75) * 13);
        const color = inPath(x, y) ? "#8e805b" : set[2 + (i % 2)];
        rect(color, X + ox, Y + oy, 1 + (i % 3), 1);
        if (!inPath(x, y) && i % 2) rect(color, X + ox + 1, Y + oy - 1, 1, 1);
      }
      if (!inPath(x, y) && !north && rand(x, y, 95) > 0.8) {
        rect(dots[x % 3], X + 7, Y + 7, 2, 1);
        rect("#d5bc77", X + 8, Y + 6, 1, 1);
        rect("#777748", X + 8, Y + 8, 1, 3);
      }
    }
}
