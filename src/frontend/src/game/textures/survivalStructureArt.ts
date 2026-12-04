import structureSheetUrl from "@/assets/survival/structure-sprites.png";
import structureSheetData from "@/data/survivalStructureSheet.json";

/** Frames of tools/structure-art/build.mjs, one 16x16 cell per camp prop. */
export interface StructureSheet {
  image: HTMLImageElement;
  tile: number;
  columns: number;
  fences: Record<string, number>;
  frames: Record<string, number>;
}

export interface StructureArt {
  /** Bed, chest, desk, wall and gate cells; null when the sheet is missing. */
  frame(name: string): HTMLCanvasElement | null;
  /** Fence cell for a N=1, E=2, S=4, W=8 neighbour mask. */
  fence(mask: number): HTMLCanvasElement | null;
}

export async function loadStructureSheet(): Promise<StructureSheet | null> {
  const image = new Image();
  image.src = structureSheetUrl;
  try {
    await image.decode();
  } catch {
    // The rectangle drawing in rendererStructures keeps the camp readable.
    return null;
  }
  const { tile, columns, fences, ...frames } = structureSheetData;
  if (image.naturalWidth !== columns * tile || image.naturalHeight % tile !== 0)
    return null;
  return {
    image,
    tile,
    columns,
    fences: fences as Record<string, number>,
    frames: frames as Record<string, number>,
  };
}

export function createStructureArt(
  makeCanvas: (width: number, height: number) => HTMLCanvasElement,
  sheet: StructureSheet | null,
): StructureArt {
  const cache = new Map<number, HTMLCanvasElement>();
  function cell(index: number) {
    const cached = cache.get(index);
    if (cached) return cached;
    const canvas = makeCanvas(sheet?.tile ?? 16, sheet?.tile ?? 16);
    const context = canvas.getContext("2d");
    if (sheet && context) {
      const { image, tile, columns } = sheet;
      context.drawImage(
        image,
        (index % columns) * tile,
        Math.floor(index / columns) * tile,
        tile,
        tile,
        0,
        0,
        tile,
        tile,
      );
    }
    cache.set(index, canvas);
    return canvas;
  }
  return {
    frame(name) {
      const index = sheet?.frames[name];
      return index === undefined ? null : cell(index);
    },
    fence(mask) {
      const index = sheet?.fences[String(mask)];
      return index === undefined ? null : cell(index);
    },
  };
}
