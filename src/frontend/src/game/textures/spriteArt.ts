import sprites from "@/data/spriteArt.json";

/** Pixel-art definitions for the generated placeholder sprites. "." is transparent, "o" is outline. */

export interface PixelSprite {
  key: string;
  pattern: string;
  palette: Readonly<Partial<Record<string, string>>>;
  /** Pixel inside the pattern that sits on the world position (feet / centre). */
  anchorX: number;
  anchorY: number;
}

export const PIXEL_SPRITES: readonly PixelSprite[] = sprites;
