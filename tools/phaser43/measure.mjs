// node tools/phaser43/measure.mjs /path/to/engines
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { measureBundle } from "../../scripts/check-bundle-budget.mjs";

const digests = {
  "phaser3.js": "9327deb5e2f7d382cd054842f641fd504b9a784a730a2bdb94ea63516790ead1",
  "phaser4.js": "5d4b22d425d03eca0dddca625c1eaf064e0fc531b988f915f8f2ffe485bc98b3",
};
const source = readFileSync(new URL("scene.js", import.meta.url));
for (const [file, digest] of Object.entries(digests)) {
  const raw = readFileSync(join(process.argv[2], file));
  if (createHash("sha256").update(raw).digest("hex") !== digest) throw Error(file);
  const dir = mkdtempSync(join(tmpdir(), "lighting-probe-"));
  try {
    writeFileSync(join(dir, file), raw);
    writeFileSync(join(dir, "scene.js"), source);
    console.log(file, measureBundle(dir));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}
