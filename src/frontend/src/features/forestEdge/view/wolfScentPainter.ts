import type { wolfEcology } from "@/timeline/projections/wolfEcology";
import type { ScentSpecies, createScentField } from "../sim/scentField";

export type ScentSnapshot = Readonly<
  Omit<ReturnType<typeof createScentField>, "step" | "deposit">
>;
type ScentContext = Pick<
  CanvasRenderingContext2D,
  | "save"
  | "restore"
  | "globalAlpha"
  | "fillStyle"
  | "strokeStyle"
  | "lineWidth"
  | "lineCap"
  | "fillRect"
  | "beginPath"
  | "arc"
  | "fill"
  | "moveTo"
  | "lineTo"
  | "stroke"
>;
type Range = NonNullable<ReturnType<typeof wolfEcology>>;
export const territoryThreshold = 0.2;
export const cellSize = 8;
export const scentLayers = [
  { kind: "deer", color: "#efe8da", texture: "dots" },
  { kind: "human", color: "#acb8ce", texture: "bars" },
  { kind: "wolf", color: "#8cd6f3", texture: "slash" },
] as const satisfies readonly {
  kind: ScentSpecies;
  color: string;
  texture: string;
}[];

// Emit each exposed side once, including holes and the outside of the grid.
export function traceTerritory(
  field: ScentSnapshot,
  edge: (x: number, y: number, endX: number, endY: number) => void,
  threshold = territoryThreshold,
) {
  const { width, height } = field;
  const mask = field.territoryMask(threshold);
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    const x = i % width;
    const y = Math.floor(i / width);
    if (!y || !mask[i - width]) edge(x, y, x + 1, y);
    if (x === width - 1 || !mask[i + 1]) edge(x + 1, y, x + 1, y + 1);
    if (y === height - 1 || !mask[i + width]) edge(x + 1, y + 1, x, y + 1);
    if (!x || !mask[i - 1]) edge(x, y + 1, x, y);
  }
}

function mark(
  ctx: ScentContext,
  texture: (typeof scentLayers)[number]["texture"],
  x: number,
  y: number,
) {
  // Separate parts of a tile keep coincident scents legible.
  switch (texture) {
    case "dots":
      ctx.fillRect(x + 1, y + 1, 2, 2);
      ctx.fillRect(x + 4, y + 1, 2, 2);
      break;
    case "bars":
      ctx.fillRect(x + 1, y + 4, 3, 1);
      ctx.fillRect(x + 1, y + 6, 3, 1);
      break;
    case "slash":
      for (let i = 0; i < 3; i++) ctx.fillRect(x + 4 + i, y + 6 - i, 2, 1);
  }
}

// Static for both motion preferences. Only the simulation ages scents.
export function paintWolfScent(
  ctx: ScentContext,
  field: ScentSnapshot,
  range: Range,
) {
  const w = field.width * cellSize;
  const h = field.height * cellSize;
  const radius = Math.min(w, h) * 0.36;
  ctx.save();
  ctx.fillStyle = "#101521";
  ctx.fillRect(0, 0, w, h);
  // A muted canopy inside a restricted sight radius. Scent extends beyond it.
  ctx.fillStyle = `hsl(215, ${10 + range.territoryCover * 0.14}%, 21%)`;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, radius, 0, Math.PI * 2);
  ctx.fill();

  for (const { kind, color, texture } of scentLayers) {
    ctx.fillStyle = color;
    for (let y = 0; y < field.height; y++) {
      for (let x = 0; x < field.width; x++) {
        const heat = field.footprintHeat(kind, x, y);
        const scent = field.intensity(kind, x, y);
        const left = x * cellSize;
        const top = y * cellSize;
        if (!heat && !scent) continue;
        const dx = left + cellSize / 2 - w / 2;
        const dy = top + cellSize / 2 - h / 2;
        const visibility = dx * dx + dy * dy <= radius * radius ? 1 : 0.55;
        if (heat > 0) {
          ctx.globalAlpha = (visibility * 0.48 * heat) / (1 + heat);
          ctx.fillRect(left, top, cellSize, cellSize);
        }
        if (scent > 0) {
          ctx.globalAlpha = (visibility * scent) / (0.25 + scent);
          mark(ctx, texture, left, top);
        }
      }
    }
  }

  ctx.globalAlpha = 1;
  ctx.strokeStyle = scentLayers[2].color;
  ctx.lineWidth = 2;
  ctx.lineCap = "square";
  ctx.beginPath();
  traceTerritory(field, (x, y, endX, endY) => {
    ctx.moveTo(x * cellSize, y * cellSize);
    ctx.lineTo(endX * cellSize, endY * cellSize);
  });
  ctx.stroke();
  ctx.restore();
}
