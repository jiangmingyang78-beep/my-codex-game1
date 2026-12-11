import Phaser from "phaser";
import { staticCanvasTexture } from "../textures/staticCanvasTexture";
import { COMBAT_FEEL_PRESETS } from "./combatFeelPresets";

const TEXTURE = "combat-text-atlas";
const FIRST = 32;
const COUNT = 95;
const COLUMNS = 16;
const STROKE = 3;
const PAD = 2;
const ROWS = Math.ceil(COUNT / COLUMNS);

type Glyph = Phaser.Types.GameObjects.BitmapText.BitmapFontCharacterData & {
  xAdvance: number;
};

export function combatTextFont(kind: string): string {
  return `${TEXTURE}:${kind}`;
}

/** Both renderers use the same precolored glyphs and black outlines. */
export function bakeCombatTextAtlas(
  scene: Phaser.Scene,
  styles: Readonly<Record<string, { color: string }>>,
): void {
  if (scene.textures.exists(TEXTURE)) return;
  const { fontSize, fontFamily } = COMBAT_FEEL_PRESETS.qol;
  const font = `${fontSize} ${fontFamily}`;
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is unavailable for combat text.");

  ctx.font = font;
  const chars = Array.from({ length: COUNT }, (_, i) =>
    String.fromCharCode(FIRST + i),
  );
  const metrics = chars.map((char) => ctx.measureText(char));
  const ascent = Math.ceil(
    Math.max(...metrics.map((m) => m.actualBoundingBoxAscent)),
  );
  const descent = Math.ceil(
    Math.max(...metrics.map((m) => m.actualBoundingBoxDescent)),
  );
  const left = Math.ceil(
    Math.max(0, ...metrics.map((m) => m.actualBoundingBoxLeft)),
  );
  const width =
    Math.ceil(
      Math.max(
        ...metrics.map((m) => Math.max(m.width, m.actualBoundingBoxRight)),
      ),
    ) +
    left +
    2 * PAD;
  const height = ascent + descent + 2 * PAD;
  const entries = Object.entries(styles);

  canvas.width = width * COLUMNS;
  canvas.height = height * ROWS * entries.length;
  ctx.font = font;
  ctx.textBaseline = "alphabetic";
  ctx.lineWidth = STROKE;
  ctx.strokeStyle = "#000000";
  ctx.lineJoin = "round";
  const size = Number.parseFloat(fontSize);

  for (const [styleIndex, [kind, { color }]] of entries.entries()) {
    const glyphs: Record<number, Glyph> = {};
    ctx.fillStyle = color;
    for (const [i, char] of chars.entries()) {
      const x = (i % COLUMNS) * width;
      const y = (styleIndex * ROWS + Math.floor(i / COLUMNS)) * height;
      const baselineX = x + left + PAD;
      const baselineY = y + PAD + ascent;
      ctx.strokeText(char, baselineX, baselineY);
      ctx.fillText(char, baselineX, baselineY);
      glyphs[FIRST + i] = {
        x,
        y,
        width,
        height,
        centerX: width / 2,
        centerY: height / 2,
        xOffset: -left - PAD,
        yOffset: 0,
        xAdvance: metrics[i].width,
        data: {},
        kerning: {},
        u0: x / canvas.width,
        v0: y / canvas.height,
        u1: (x + width) / canvas.width,
        v1: (y + height) / canvas.height,
      };
    }
    scene.cache.bitmapFont.add(combatTextFont(kind), {
      texture: TEXTURE,
      frame: null,
      data: {
        font: TEXTURE,
        size,
        lineHeight: height,
        retroFont: false,
        chars: glyphs,
      },
    });
  }
  const texture = staticCanvasTexture(scene.textures, TEXTURE, canvas);
  if (!texture) throw new Error("Cannot register the combat text atlas.");
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
}
