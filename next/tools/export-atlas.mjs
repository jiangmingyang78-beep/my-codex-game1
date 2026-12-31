// Writes shared/data/atlas-6047.bin from the old Tidal terrain generator.
// With --check, compares with the committed file and writes nothing.
import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";

const ENGINE = new URL("../../src/frontend/tidal/engine/", import.meta.url);
const PUBLIC = new URL("../../src/frontend/public/", import.meta.url);
const OUTPUT = new URL("../shared/data/atlas-6047.bin", import.meta.url);

// Imported dynamically so a missing root install can be reported.
async function loadGenerator() {
  try {
    return await Promise.all(
      ["resources.js", "offline/numeric.js", "valley.js"].map((file) => import(new URL(file, ENGINE).href)),
    );
  } catch (error) {
    if (error.code !== "ERR_MODULE_NOT_FOUND") throw error;
    console.error(`${error.message}\nRun \`pnpm install --frozen-lockfile\` in the repository root first.`);
    process.exit(1);
  }
}

async function buildAtlas() {
  const [{ preload }, { initLayers }, { valley }] = await loadGenerator();
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (path) => new Response(await readFile(new URL(path, PUBLIC)));
  try {
    await preload("");
    await initLayers("");
  } finally {
    globalThis.fetch = realFetch;
  }
  const v = await valley(6047, 448);

  const cells = 448 * 324;
  if (v.N !== cells) throw new Error(`expected ${cells} cells, got ${v.N}`);
  const out = Buffer.alloc(cells * 5);
  for (let i = 0; i < cells; i++) {
    const surface = v.sea[i] ? 2 : v.B.depth(i) > 0.026 ? 1 : 0;
    out.writeInt16LE(Math.round(v.bed[i] * 100), i * 2);
    out[cells * 2 + i] = surface ? 12 : v.biome[i] === 12 ? 8 : v.biome[i];
    out[cells * 3 + i] = surface;
    out[cells * 4 + i] = Math.round(Math.min(1, Math.max(0, v.tree[i])) * 255);
  }
  return out;
}

const args = process.argv.slice(2);
if (args.some((arg) => arg !== "--check")) {
  console.error("usage: node tools/export-atlas.mjs [--check]");
  process.exit(1);
}

const atlas = await buildAtlas();
const summary = `${atlas.length} bytes, sha256 ${createHash("sha256").update(atlas).digest("hex")}`;
if (args.includes("--check")) {
  if (!atlas.equals(await readFile(OUTPUT))) {
    console.error(`export differs from the committed atlas: ${summary}`);
    process.exit(1);
  }
  console.log(`committed atlas matches: ${summary}`);
} else {
  await writeFile(OUTPUT, atlas);
  console.log(`wrote atlas: ${summary}`);
}
