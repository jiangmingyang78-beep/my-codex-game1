import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { PNG } from "pngjs";
import sharp from "sharp";
import {
  TERRAIN_NORMAL_PRESETS,
  bakeTerrainBaseNormals,
} from "../src/frontend/src/game/textures/terrainNormalMath.mjs";
import { encodeRgbaPng } from "./hero-sheets/png.mjs";

const USAGE = "Usage: node tools/generate-normal-maps.mjs [--frame-size WxH] [--preset snow|scorched|water|ice] [image.png | directory ...]";
const LIN_SHEET = new URL(
  "../src/frontend/public/assets/sprites/heroes/lin_tinder.png",
  import.meta.url,
);
const isDiffuse = (name) => /\.png$/i.test(name) && !/_(n|normal|emissive)\.png$/i.test(name);
const normalPath = (input) => input.replace(/\.png$/i, "_n.png");
const neutral = [128, 128, 255];

function readInputs(input) {
  if (fs.statSync(input).isDirectory()) {
    return fs.readdirSync(input, { withFileTypes: true })
      .filter((entry) => entry.isFile() && isDiffuse(entry.name))
      .map((entry) => path.join(input, entry.name))
      .sort();
  }
  if (!isDiffuse(input)) throw new Error(`Expected a diffuse PNG: ${input}`);
  return [input];
}

function readPng(file) {
  return PNG.sync.read(fs.readFileSync(file));
}

function sobelNormals({ width, height, data }, frameWidth, frameHeight) {
  const heights = new Float32Array(width * height);
  const pixels = Buffer.alloc(data.length);
  for (let i = 0; i < heights.length; i++) {
    const p = 4 * i;
    const luminance = (0.2126 * data[p] + 0.7152 * data[p + 1] + 0.0722 * data[p + 2]) / 255;
    heights[i] = (data[p + 3] / 255) * (0.35 + 0.65 * luminance);
  }

  const encode = (value) => Math.round((value + 1) * 127.5);
  for (let y = 0; y < height; y++) {
    const top = y % frameHeight === 0 ? y : y - 1;
    const bottom = (y + 1) % frameHeight === 0 ? y : y + 1;
    for (let x = 0; x < width; x++) {
      const center = y * width + x;
      const p = 4 * center;
      pixels[p + 3] = data[p + 3];
      if (!data[p + 3]) {
        pixels.set(neutral, p);
        continue;
      }
      const left = x % frameWidth === 0 ? x : x - 1;
      const right = (x + 1) % frameWidth === 0 ? x : x + 1;
      const tl = heights[top * width + left];
      const tr = heights[top * width + right];
      const bl = heights[bottom * width + left];
      const br = heights[bottom * width + right];
      const dx = (tl + 2 * heights[y * width + left] + bl) -
        (tr + 2 * heights[y * width + right] + br);
      // Image Y increases downward, while Light2D's positive Y points upward.
      const dy = (bl + 2 * heights[bottom * width + x] + br) -
        (tl + 2 * heights[top * width + x] + tr);
      const length = Math.hypot(dx, dy, 2);
      pixels[p] = encode(dx / length);
      pixels[p + 1] = encode(dy / length);
      pixels[p + 2] = encode(2 / length);
    }
  }
  return pixels;
}

// Laigter processes the middle repeat with neighbors on all sides.
function makeTiledInput({ width, height, data }, material) {
  const tile = Buffer.from(data);
  if (material === "scorched") {
    for (let p = 0; p < tile.length; p += 4) {
      tile[p + 1] = tile[p];
      tile[p + 2] = tile[p];
    }
  }
  const stride = width * 4;
  const tiled = Buffer.alloc(tile.length * 9);
  for (let y = 0; y < height * 3; y++) {
    const start = (y % height) * stride;
    for (let x = 0; x < 3; x++)
      tile.copy(tiled, (y * 3 + x) * stride, start, start + stride);
  }
  return encodeRgbaPng(width * 3, height * 3, tiled);
}

function cropTiledNormal(normal, { width, height }) {
  const stride = width * 4;
  const pixels = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y++) {
    const start = ((height + y) * 3 + 1) * stride;
    normal.data.copy(pixels, y * stride, start, start + stride);
  }
  return pixels;
}

function createLaigterRunner() {
  const configuredBin = process.env.LAIGTER_BIN?.trim() || "laigter";
  const bin = /[/\\]/.test(configuredBin) ? path.resolve(configuredBin) : configuredBin;
  let inputFlags = ["-i", "-d"];
  return (input, diffuse, material) => {
    if (!inputFlags.length) return null;
    let dir;
    try {
      dir = fs.mkdtempSync(path.join(os.tmpdir(), "emberwood-normals-"));
      const staged = path.join(dir, "diffuse.png");
      if (material) fs.writeFileSync(staged, makeTiledInput(diffuse, material));
      else fs.copyFileSync(input, staged);
      for (const flag of inputFlags) {
        const result = spawnSync(bin, ["--no-gui", flag, staged, "-n"], {
          cwd: dir,
          encoding: "utf8",
          timeout: 30_000,
          windowsHide: true,
        });
        if (result.error) {
          console.warn(`[Laigter] ${result.error.message}. Using Sobel.`);
          inputFlags = [];
          return null;
        }
        const output = normalPath(staged);
        if (result.status === 0 && fs.existsSync(output)) {
          inputFlags = [flag];
          const normal = readPng(output);
          const repeat = material ? 3 : 1;
          if (normal.width !== diffuse.width * repeat || normal.height !== diffuse.height * repeat)
            throw new Error("output dimensions differ from the diffuse PNG");
          const pixels = material ? cropTiledNormal(normal, diffuse) : normal.data;
          // Preserve the diffuse silhouette and neutral RGB in transparent texels.
          for (let p = 0; p < pixels.length; p += 4) {
            const alpha = diffuse.data[p + 3];
            if (!alpha) pixels.set(neutral, p);
            pixels[p + 3] = alpha;
          }
          return pixels;
        }
        fs.rmSync(output, { force: true });
      }
      console.warn(`[Laigter] No normal map produced for ${path.basename(input)}. Using Sobel.`);
      return null;
    } catch (error) {
      console.warn(`[Laigter] ${path.basename(input)}: ${error.message}. Using Sobel.`);
      return null;
    } finally {
      if (dir) fs.rmSync(dir, { recursive: true, force: true });
    }
  };
}

async function main(argv) {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      help: { type: "boolean" },
      "frame-size": { type: "string" },
      preset: { type: "string" },
    },
  });
  if (values.help) {
    console.log(USAGE);
    return;
  }
  const frameSize = values["frame-size"];
  const region = frameSize && /^([1-9]\d*)x([1-9]\d*)$/i.exec(frameSize);
  const preset = values.preset;
  if (frameSize !== undefined && !region) throw new Error(USAGE);
  if (preset !== undefined && !Object.hasOwn(TERRAIN_NORMAL_PRESETS, preset))
    throw new Error(USAGE);
  const inputs = positionals.length
    ? [...new Set(positionals.flatMap((input) => readInputs(path.resolve(input))))]
    : [fileURLToPath(LIN_SHEET)];
  if (!inputs.length) throw new Error("No diffuse PNG files found.");
  const laigter = createLaigterRunner();
  for (const input of inputs) {
    const diffuse = readPng(input);
    const { width, height } = diffuse;
    const [frameWidth, frameHeight] = region
      ? region.slice(1).map(Number)
      : positionals.length ? [width, height] : [32, 32];
    if (width % frameWidth || height % frameHeight)
      throw new Error(`${input}: ${width}x${height} does not fit a ${frameWidth}x${frameHeight} frame grid.`);
    const inferred = path.parse(input).name.toLowerCase();
    const material = preset ?? (width === 16 && height === 16 &&
      Object.hasOwn(TERRAIN_NORMAL_PRESETS, inferred) ? inferred : undefined);
    if (material && (width !== 16 || height !== 16 ||
      diffuse.data.some((value, i) => i % 4 === 3 && value !== 255)))
      throw new Error(`${input}: terrain presets require an opaque 16x16 PNG.`);
    const normal = laigter(input, diffuse, material);
    const hero = path.dirname(input) === path.dirname(fileURLToPath(LIN_SHEET));
    const pngPath = normalPath(input);
    const output = hero ? pngPath.replace(/\.png$/i, ".webp") : pngPath;
    const pixels = material
      ? Buffer.from(bakeTerrainBaseNormals(diffuse.data, width, height, material, normal ?? undefined))
      : normal ?? sobelNormals(diffuse, frameWidth, frameHeight);
    const image = sharp(pixels, { raw: { width, height, channels: 4 } });
    await (hero
      ? image.webp({ lossless: true, effort: 6, quality: 100, exact: true })
      : image.png({ compressionLevel: 9, adaptiveFiltering: true })
    ).toFile(output);
    console.log(`[${normal ? "Laigter" : "Sobel"}] ${path.relative(process.cwd(), output)} (${width}x${height}${material ? `, ${material}` : ""})`);
  }
}

try {
  await main(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
