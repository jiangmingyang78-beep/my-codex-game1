import { ok } from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, parse, resolve } from "node:path";
import { decodePNG } from "./pixel-png.mjs";

const help = "Usage: node tools/gen-normals.mjs sprite.png [32x32]";
function generate(file, grid) {
  ok(file && /\.png$/i.test(file) && !/_n\.png$/i.test(file) && process.argv.length <= 4, help);
  const source = decodePNG(readFileSync(file));
  const stage = mkdtempSync(join(tmpdir(), "emberwood-normals-"));
  const output = join(stage, parse(file).name + "_n.png");
  const args = [resolve(file), "-o", output];
  if (grid !== undefined) {
    ok(/^[1-9]\d*x[1-9]\d*$/.test(grid), help);
    const [w, h] = grid.split("x").map(Number);
    ok(!(source.w % w || source.h % h), "sheet not divisible by frame size");
    args.push("--frame-size", grid);
  }
  // Optional external MIT CLI on PATH, listed in knip.json under ignoreBinaries.
  const result = spawnSync("spritefusion-sprite-normals", args, { stdio: "inherit", timeout: 120000 });
  if (result.error?.code === "ENOENT") throw new Error("Missing spritefusion-sprite-normals on PATH. See tools/integrate-sprite-normals.md");
  if (result.error) throw result.error;
  ok(result.status === 0, "normal generation failed");
  const color = grid ? output.replace(/\.png$/, ".color.png") : file;
  const diffuse = decodePNG(readFileSync(color));
  const normal = decodePNG(readFileSync(output));
  ok(normal.w === diffuse.w && normal.h === diffuse.h, "atlas size mismatch");
  const pair = join(stage, "pair");
  mkdirSync(pair);
  copyFileSync(color, join(pair, parse(file).base));
  copyFileSync(output, join(pair, parse(output).base));
  console.log("Inspect pair in", pair);
}

try {
  if (process.argv[2] === "--help") console.log(help);
  else generate(...process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
