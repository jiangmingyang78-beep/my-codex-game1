import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32, deflateSync } from "node:zlib";

function chunk(name, data) {
  const bytes = Buffer.alloc(12 + data.length);
  bytes.writeUInt32BE(data.length);
  bytes.write(name, 4);
  data.copy(bytes, 8);
  bytes.writeUInt32BE(crc32(bytes.subarray(4, -4)), bytes.length - 4);
  return bytes;
}

function fixture(noisy) {
  const header = Buffer.from("00000010000000100806000000", "hex");
  const pixels = Buffer.alloc(16 * 65);
  for (let i = 0; i < 256; i++) {
    const offset = Math.floor(i / 16) * 65 + 1 + i % 16 * 4;
    pixels[offset] = noisy ? i : 100;
    pixels[offset + 3] = i === 0 ? 0 : noisy && i === 1 ? 8 : 255;
  }
  return Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), chunk("IHDR", header),
    chunk("IDAT", deflateSync(pixels)), chunk("IEND", Buffer.alloc(0))]);
}

const root = mkdtempSync(join(tmpdir(), "emberwood-check-"));
const run = (script, args, expected) => {
  const r = spawnSync(process.execPath, [join(import.meta.dirname, script + ".mjs"), ...args], {
    encoding: "utf8", env: { ...process.env, TMP: root, TEMP: root, TMPDIR: root },
  });
  assert.equal(r.status, expected, r.stdout + r.stderr);
  return r.stdout + r.stderr;
};
try {
  const check = "pixel-pipeline-check";
  const sprite = join(root, "hero.png");
  writeFileSync(sprite, fixture(false));
  assert.match(run(check, [root], 1), /missing _n/);
  writeFileSync(join(root, "hero_n.png"), fixture(false));
  const clean = run(check, [root, "--strict"], 0);
  assert.match(clean, /colors=1 partialEdge=0 isolated=0/);
  process.stdout.write(clean);
  writeFileSync(sprite, fixture(true));
  const noisy = run(check, [root, "--strict"], 1);
  assert.match(noisy, /colors=255 partialEdge=1/);
  assert.match(noisy, /possible fake pixel art/);
  process.stdout.write(noisy);
  assert.match(run(check, [root, "--grid", "3"], 1), /off grid/);
  writeFileSync(sprite, Buffer.from("invalid"));
  assert.match(run(check, [root], 1), /bad PNG/);
  writeFileSync(join(root, "sprite.webp"), Buffer.alloc(0));
  assert.match(run(check, [root], 1), /WebP needs/);

  // A local CLI double exercises the wrapper without fetching or running external code.
  mkdirSync(join(root, "tools"));
  const mock = join(root, "tools/render.mjs");
  for (const duration of [100, 0]) {
    writeFileSync(mock, `
      import { mkdirSync, writeFileSync } from "node:fs";
      import { join } from "node:path";
      const [, , id, sheet, out, stage] = process.argv;
      if (sheet !== "--sheet" || out !== "--out") process.exit(2);
      const dir = join(stage, id);
      mkdirSync(dir, {recursive:true});
      writeFileSync(join(dir,"test.png"), Buffer.from("${fixture(false).toString("base64")}", "base64"));
      const rect = {x:0,y:0,w:16,h:16};
      writeFileSync(join(dir,"test.json"), JSON.stringify({
        frames:[{filename:"test 0",frame:rect,sourceSize:rect,spriteSourceSize:rect,
          duration:${duration},rotated:false,trimmed:false}],
        meta:{image:"test.png",format:"RGBA8888",size:rect,
          frameTags:[{name:"test",from:0,to:0,direction:"forward"}],
          pixelfx:{id,frames:1,columns:1,fps:10,pivot:[8,8],frameSize:[16,16],loop:false}}
      }));
    `);
    const log = run("bake-pixelfx", [root, "fire/test"], duration ? 0 : 1);
    assert.match(log, duration ? /Validated 1 frames/ : /invalid duration/);
  }
  console.log("PASS missing pair, clean, noise, grid, corrupt PNG, WebP fallback, atlas, bad duration");
} finally {
  rmSync(root, { recursive: true, force: true });
}
