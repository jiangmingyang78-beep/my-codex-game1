/**
 * Generate 192×192 WebP portraits at quality 85 for 96 CSS pixel frames.
 * Run with node tools/process-hero-portraits.mjs.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const HERO_IDS = [
  "lin_tinder",
  "gale_smith",
  "suheng_herb",
  "corvus_hunt",
  "alvin_scribe",
];

const TARGET_SIZE = 192;

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const backupDir = path.join(rootDir, "assets/portraits-backup");
const outDir = path.join(rootDir, "src/frontend/public/assets/portraits");

if (process.argv.includes("--help")) {
  console.log("Usage: node tools/process-hero-portraits.mjs [--help]");
  console.log("Read assets/portraits-backup/*.orig.jpg and replace the five hero WebPs.");
  process.exit(0);
}

// Check the full source set before replacing any existing portrait.
for (const heroId of HERO_IDS) {
  const source = path.join(backupDir, `${heroId}.orig.jpg`);
  if (!fs.existsSync(source)) {
    throw new Error(`Missing source backup portrait: ${source}. Restore the original JPEG from Git before running this tool.`);
  }
}
fs.mkdirSync(outDir, { recursive: true });

for (const heroId of HERO_IDS) {
  const srcPath = path.join(backupDir, `${heroId}.orig.jpg`);
  const meta = await sharp(srcPath).metadata();
  const w = meta.width ?? 0;
  const h = meta.height ?? 0;
  if (w < TARGET_SIZE || h < TARGET_SIZE) {
    throw new Error(`Source portrait is too small: ${srcPath} (${w}x${h})`);
  }

  let pipeline = sharp(srcPath);
  if (w !== h) {
    const side = Math.min(w, h);
    const left = Math.floor((w - side) / 2);
    // Prefer to the head and upper body (tops are trimmed in the opposite direction) when non-correction is not the norm)
    const top = Math.min(h - side, Math.floor((h - side) * 0.15));
    pipeline = pipeline.extract({ left, top, width: side, height: side });
  }

  const outPath = path.join(outDir, `${heroId}.webp`);
  await pipeline
    .resize(TARGET_SIZE, TARGET_SIZE, {
      kernel: sharp.kernel.lanczos3,
      fastShrinkOnLoad: false,
    })
    .webp({ quality: 85, effort: 6 })
    .toFile(outPath);

  const outMeta = await sharp(outPath).metadata();
  const bytes = fs.statSync(outPath).size;
  console.log(
    `${heroId}.webp: ${w}x${h} -> ${outMeta.width}x${outMeta.height} (${outMeta.format}, ${bytes} bytes)`,
  );
}
