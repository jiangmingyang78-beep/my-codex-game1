import {
  size as ICON_SIZE,
  palette,
  patterns,
} from "@/data/equipmentIcons.json";

const PALETTE: Readonly<Record<string, string>> = palette;
const PATTERNS: Readonly<Record<string, string>> = patterns;

const iconUrls = new Map<string, string>();

export function getEquipmentIconUrl(itemId: string): string | null {
  if (typeof document === "undefined" || !Object.hasOwn(PATTERNS, itemId)) {
    return null;
  }
  const cached = iconUrls.get(itemId);
  if (cached !== undefined) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = ICON_SIZE;
  canvas.height = ICON_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;

  const rows = PATTERNS[itemId].trim().split("\n");
  for (const [y, row] of rows.entries()) {
    for (let x = 0; x < row.length; x++) {
      const color = PALETTE[row[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }

  const url = canvas.toDataURL();
  iconUrls.set(itemId, url);
  return url;
}
