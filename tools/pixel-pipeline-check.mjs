import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";
import { decodePNG } from "./pixel-png.mjs";

const help = `Usage: node tools/pixel-pipeline-check.mjs DIR [--grid 16x16] [--colors 48]
  Recursively inspect PNG/WebP. Grid accepts N or WxH. Count visible RGB.
  --decoder PATH  trusted offline executable: absolute WebP path in, PNG stdout
  --no-normals    skip pair requirement for unlit assets
  --strict        fail on palette and alpha warnings too
  --help          show this help
Exit 0 complete, 1 failed or incomplete, 2 invalid arguments.`;

function inspect({ w, h, rgba }) {
  const colors = new Set();
  let edge = 0, isolated = 0;
  for (let i = 0; i < w * h; i++) {
    const alpha = rgba[i * 4 + 3];
    if (!alpha) continue;
    colors.add(rgba.readUIntBE(i * 4, 3));
    const x = i % w, y = Math.floor(i / w);
    let neighbors = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if ((!dx && !dy) || x + dx < 0 || x + dx >= w || y + dy < 0 || y + dy >= h) continue;
        if (rgba[(i + dx + dy * w) * 4 + 3]) neighbors++;
      }
    }
    if (!neighbors) isolated++;
    if (neighbors < 8 && alpha < 255) edge++;
  }
  return { colors: colors.size, edge, isolated };
}

function check(root, options, gx, gy, limit) {
  let failures = 0, warnings = 0, count = 0;
  function fail(message) {
    console.error("ERROR", message);
    failures++;
  }
  function read(path, normal) {
    const name = relative(root, path);
    try {
      let bytes;
      if (/\.webp$/i.test(path)) {
        if (!options.decoder) throw new Error("WebP needs --decoder PATH or lossless PNG export");
        const result = spawnSync(resolve(options.decoder), [path], { maxBuffer: 80 << 20, timeout: 30000 });
        if (result.error) throw result.error;
        if (result.status !== 0) throw new Error("WebP decoder failed");
        bytes = result.stdout;
      } else bytes = readFileSync(path);
      const image = decodePNG(bytes);
      const { w, h } = image;
      if (w % gx || h % gy) fail(name + " off grid " + gx + "x" + gy);
      if (!normal) {
        const { colors, edge, isolated } = inspect(image);
        console.log(`${name} ${w}x${h} colors=${colors} partialEdge=${edge} isolated=${isolated}`);
        if (!colors) fail(name + " empty sprite");
        if (colors > limit || edge || isolated) {
          warnings++;
          console.warn("WARN", name, colors > limit ? "possible fake pixel art (>" + limit + " colors)" : "",
            edge || isolated ? "inspect alpha noise" : "");
        }
      }
      return { w, h };
    } catch (error) {
      fail(name + " " + error.message);
    }
  }
  function walk(dir) {
    const groups = new Map();
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      if (!entry.isFile() || !/\.(png|webp)$/i.test(entry.name)) continue;
      const stem = entry.name.replace(/\.[^.]+$/, "");
      const key = stem.replace(/_n$/, "");
      if (!groups.has(key)) groups.set(key, { base: [], normal: [] });
      groups.get(key)[key === stem ? "base" : "normal"].push(path);
    }
    for (const [key, { base, normal }] of groups) {
      const name = relative(root, join(dir, key));
      if (!base.length) fail(name + " orphan normal");
      if (normal.length > 1) fail(name + " ambiguous normals");
      if (options.normals && !normal.length) fail(name + " missing _n.png or _n.webp");
      const maps = normal.map(path => read(path, true));
      for (const path of base) {
        count++;
        const size = read(path, false);
        if (size && maps.some(m => m && (size.w !== m.w || size.h !== m.h))) fail(name + " normal size mismatch");
      }
    }
  }
  try { walk(root); } catch (error) { fail(error.message); }
  if (!count) fail("no base PNG/WebP files");
  console.log(`assets=${count} warnings=${warnings} errors=${failures}`);
  process.exitCode = failures || (options.strict && warnings) ? 1 : 0;
}

try {
  const { values, positionals } = parseArgs({
    allowPositionals: true, allowNegative: true,
    options: {
      help: { type: "boolean" }, strict: { type: "boolean" },
      normals: { type: "boolean", default: true }, decoder: { type: "string" },
      grid: { type: "string", default: "16" }, colors: { type: "string", default: "48" },
    },
  });
  if (values.help) console.log(help);
  else {
    const [gx, gy = gx] = values.grid.split("x").map(Number);
    const limit = Number(values.colors);
    if (positionals.length !== 1 || !/^\d+(x\d+)?$/.test(values.grid) ||
        ![gx, gy, limit].every(n => Number.isSafeInteger(n) && n > 0)) throw new Error(help);
    check(resolve(positionals[0]), values, gx, gy, limit);
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
