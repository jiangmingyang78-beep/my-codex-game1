import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { encodeRgbaPng } from "../hero-sheets/png.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const source = JSON.parse(fs.readFileSync(path.join(root, "docs/art/terrain-masters/tiles.json"), "utf8"));
const out = path.join(root, ".cache/terrain-art");
fs.mkdirSync(out, { recursive: true });
const { size, tiles } = source;
const panels = [];

for (const [name, { palette, rows }] of Object.entries(tiles)) {
  if (rows.length !== size || rows.some((row) => row.length !== size))
    throw new Error(`${name}: expected ${size} x ${size} pixels`);
  const rgba = Buffer.alloc(size * size * 4);
  rows.join("").split("").forEach((symbol, i) => {
    const color = palette[symbol];
    if (!/^#[\dA-F]{6}$/i.test(color ?? "")) throw new Error(`${name}: unknown color ${symbol}`);
    const rgb = [1, 3, 5].map((start) => Number.parseInt(color.slice(start, start + 2), 16));
    rgba.set([...rgb, 255], i * 4);
  });
  // Opposite edges use the base tone: no hard stripe at the repeat boundary.
  const at = (x, y) => rgba.subarray((y * size + x) * 4, (y * size + x + 1) * 4);
  for (let p = 0; p < size; p++) {
    if (!at(0, p).equals(at(size - 1, p)) || !at(p, 0).equals(at(p, size - 1)))
      throw new Error(`${name}: mismatched repeat edge at ${p}`);
  }
  const png = encodeRgbaPng(size, size, rgba);
  fs.writeFileSync(path.join(out, `${name}.png`), png);
  const repeat = await sharp({ create: { width: size * 3, height: size * 3, channels: 4, background: "#000000" } })
    .composite(Array.from({ length: 9 }, (_, i) => ({ input: png, left: (i % 3) * size, top: Math.floor(i / 3) * size })))
    .png().toBuffer();
  const large = await sharp(repeat).resize(384, 384, { kernel: "nearest" }).png().toBuffer();
  fs.writeFileSync(path.join(out, `${name}-repeat.png`), large);
  panels.push({ input: large, left: panels.length * 400 + 16, top: 16 });
  console.log(`${name}: ${size}x${size}, opaque, ${Object.keys(palette).length} colors, opposite edges match`);
}

await sharp({ create: { width: 816, height: 416, channels: 4, background: "#141824" } })
  .composite(panels).png().toFile(path.join(out, "repeat-preview.png"));
console.log("Drafts and 3x3 nearest-neighbor previews: .cache/terrain-art");
