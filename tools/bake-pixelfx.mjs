import { ok } from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { decodePNG } from "./pixel-png.mjs";

const help = "Usage: node tools/bake-pixelfx.mjs TRUSTED_PIXELFX_CHECKOUT category/effect";
const positive = n => Number.isSafeInteger(n) && n > 0;

function validate(dir, id) {
  const name = id.split("/")[1];
  const { frames, meta } = JSON.parse(readFileSync(join(dir, name + ".json"), "utf8"));
  ok(Array.isArray(frames) && frames.length, "empty frames");
  ok(meta?.image === name + ".png" && meta.format === "RGBA8888", "wrong image or format");
  const image = decodePNG(readFileSync(join(dir, meta.image)));
  ok(image.type === 6 && image.w === meta.size?.w && image.h === meta.size?.h, "wrong PNG type or dimensions");
  let clear = false, visible = false;
  for (let i = 3; i < image.rgba.length; i += 4) {
    if (image.rgba[i]) visible = true;
    else clear = true;
  }
  ok(clear && visible, "expected transparent background and visible pixels");
  const p = meta.pixelfx;
  ok(p?.id === id && p.frames === frames.length && typeof p.loop === "boolean", "wrong effect metadata");
  ok(positive(p.columns) && p.columns <= frames.length && Number.isFinite(p.fps) && p.fps > 0, "invalid columns/fps");
  ok(Array.isArray(p.pivot) && p.pivot.length === 2 && p.pivot.every(Number.isFinite), "invalid pivot");
  ok(Array.isArray(p.frameSize) && p.frameSize.length === 2 && p.frameSize.every(positive), "invalid frameSize");
  const [w, h] = p.frameSize;
  ok(image.w === w * p.columns && image.h === h * Math.ceil(frames.length / p.columns), "invalid layout");
  const tag = meta.frameTags?.[0];
  ok(tag?.name === name && tag.from === 0 && tag.to === frames.length - 1 && tag.direction === "forward", "invalid tag");
  frames.forEach((item, i) => {
    const r = item.frame;
    ok(r?.w === w && r.h === h && r.x === i % p.columns * w && r.y === Math.floor(i / p.columns) * h,
      "invalid rectangle at " + i);
    ok(item.filename === name + " " + i && item.rotated === false && item.trimmed === false &&
      item.sourceSize?.w === w && item.sourceSize.h === h && item.spriteSourceSize?.x === 0 &&
      item.spriteSourceSize.y === 0 && item.spriteSourceSize.w === w && item.spriteSourceSize.h === h,
      "invalid frame geometry at " + i);
    ok(positive(item.duration) && item.duration === Math.round(1000 / p.fps), "invalid duration at " + i);
  });
  console.log("Validated", frames.length, "frames in", dir);
}

function bake(root, id) {
  ok(process.argv.length === 4 && root && /^[a-z0-9][a-z0-9_-]*\/[a-z0-9][a-z0-9_-]*$/i.test(id), help);
  const cwd = resolve(root);
  ok(existsSync(join(cwd, "tools/render.mjs")), "Supply a reviewed local patch-gg/pixelfx checkout with tools/render.mjs");
  const stage = mkdtempSync(join(tmpdir(), "emberwood-pixelfx-"));
  console.log("Staging", stage);
  const result = spawnSync(process.execPath, ["tools/render.mjs", id, "--sheet", "--out", stage],
    { cwd, stdio: "inherit", timeout: 120000 });
  if (result.error) throw result.error;
  ok(result.status === 0, "pixelfx rendering failed");
  validate(join(stage, id), id);
}

try {
  if (process.argv[2] === "--help") console.log(help);
  else bake(...process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
