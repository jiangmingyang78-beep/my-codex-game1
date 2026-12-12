import oreSheetUrl from "@/assets/survival/quarry-veins.png";
import rockSheetUrl from "@/assets/survival/rock-sprites.png";
import quarryArt from "@/data/survivalQuarryArt.json";
import rockArt from "@/data/survivalRockArt.json";
import rockSheetData from "@/data/survivalRockSheet.json";

const TILE_SIZE = 16;

/** Frames of tools/rock-art/build.mjs: one boulder and one stone pile per material. */
export interface RockSheet {
  image: HTMLImageElement;
  tile: number;
  columns: number;
  forms: Record<string, number[]>;
}

export async function loadRockSheet(): Promise<RockSheet | null> {
  const image = new Image();
  image.src = rockSheetUrl;
  try {
    await image.decode();
  } catch {
    // The pixel patterns keep Survival playable without the sheet.
    return null;
  }
  const { tile, columns, forms } = rockSheetData;
  if (image.naturalWidth !== columns * tile || image.naturalHeight % tile !== 0)
    return null;
  return { image, tile, columns, forms: forms as Record<string, number[]> };
}

export async function loadQuarryVeins(): Promise<HTMLImageElement | null> {
  const sheet = new Image();
  sheet.src = oreSheetUrl;
  try {
    await sheet.decode();
    if (
      sheet.naturalWidth === 4 * TILE_SIZE &&
      sheet.naturalHeight === TILE_SIZE
    )
      return sheet;
  } catch {
    // The previous pixel patterns keep Survival playable offline.
  }
  return null;
}

export function createSurvivalRockArt<T extends { image: HTMLCanvasElement }>(
  ores: Record<string, { color: string }>,
  pixelArt: (
    pattern: string,
    palette: Record<string, string>,
    anchorX: number,
    anchorY: number,
    size: number,
    refine: boolean,
  ) => T,
  makeCanvas: (width: number, height: number) => HTMLCanvasElement,
  oreSheet: HTMLImageElement | null = null,
  rockSheet: RockSheet | null = null,
) {
  const chipColors: Record<string, string> = {
    coal: "#535565",
    stone: "#b3bcc0",
  };
  for (const [id, ore] of Object.entries(ores)) chipColors[id] = ore.color;

  const icons: Record<string, T> = {};
  const framesByMaterial = Object.fromEntries(
    Object.entries(rockArt).map(([id, art]) => {
      const palette = {
        r: art.rock,
        s: art.shade,
        d: art.dark,
        b:
          id === "coal"
            ? "#272934"
            : id === "stone"
              ? "#ab8c64"
              : chipColors[id],
        h: art.light,
      };
      if ("icon" in art) {
        icons[id] = pixelArt(
          art.icon,
          { ...palette, o: art.dark },
          0,
          0,
          12,
          false,
        );
      }
      const framePalette =
        id === "copper" || id === "iron"
          ? { ...quarryArt.oreRockPalette, ...quarryArt.oreColors[id] }
          : palette;
      const variants = art.forms.map((form, variant) => {
        const intact = makeCanvas(TILE_SIZE, TILE_SIZE);
        const context = intact.getContext("2d");
        const cell = rockSheet?.forms[id]?.[variant];
        if (oreSheet && (id === "copper" || id === "iron")) {
          const column = (id === "copper" ? 0 : 2) + variant;
          context?.drawImage(
            oreSheet,
            column * TILE_SIZE,
            0,
            TILE_SIZE,
            TILE_SIZE,
            0,
            0,
            TILE_SIZE,
            TILE_SIZE,
          );
        } else if (rockSheet && cell !== undefined) {
          context?.drawImage(
            rockSheet.image,
            (cell % rockSheet.columns) * rockSheet.tile,
            Math.floor(cell / rockSheet.columns) * rockSheet.tile,
            rockSheet.tile,
            rockSheet.tile,
            0,
            0,
            TILE_SIZE,
            TILE_SIZE,
          );
        } else {
          const { image } = pixelArt(form, framePalette, 0, 0, 0, false);
          context?.drawImage(image, 0, TILE_SIZE - 1 - image.height);
        }
        const frames = [intact];
        const crackStages = id === "coal" ? 2 : 1;
        function damagedFrame(hits: number) {
          const target = Math.min(hits, crackStages);
          for (let stage = frames.length; stage <= target; stage++) {
            const canvas = makeCanvas(TILE_SIZE, TILE_SIZE);
            const g = canvas.getContext("2d");
            if (!g) throw new Error("Canvas 2D is unavailable.");
            g.drawImage(frames[stage - 1], 0, 0);
            g.globalCompositeOperation = "source-atop";
            if (variant) {
              g.translate(TILE_SIZE, 0);
              g.scale(-1, 1);
            }
            g.fillStyle = art.light;
            g.fillRect(stage === 1 ? 7 : 5, stage === 1 ? 7 : 10, 1, 1);
            g.fillStyle = id === "coal" ? "#100f1c" : "#302537";
            if (stage === 1) {
              g.fillRect(9, 6, 1, 2);
              g.fillRect(7, 8, 3, 1);
              g.fillRect(7, 9, 1, 1);
            } else {
              g.fillRect(6, 10, 2, 1);
              g.fillRect(5, 11, 2, 1);
              g.fillRect(4, 12, 2, 1);
              g.fillRect(8, 10, 2, 1);
              g.fillRect(10, 11, 2, 1);
            }
            frames.push(canvas);
          }
          return frames[target];
        }
        return damagedFrame;
      });
      return [id, variants];
    }),
  );

  return {
    icons,
    chipColor: (material: string) => chipColors[material] ?? chipColors.stone,
    frame(
      material: string,
      variantRoll: number,
      hits: number,
    ): HTMLCanvasElement {
      const variants = framesByMaterial[material] ?? framesByMaterial.stone;
      const frames = variants[Math.floor(variantRoll * variants.length)];
      return frames(hits);
    },
  };
}
