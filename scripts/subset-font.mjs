import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import subsetFont from "subset-font";

const root = fileURLToPath(new URL("../", import.meta.url));
const fontDir = resolve(root, "src/frontend/public/fonts");
const src = resolve(root, "src/frontend/src");
const chars = new Set(Array.from({ length: 95 }, (_, i) => String.fromCharCode(i + 32)));

function add(text) {
  for (const char of text) if (!/\p{Cc}/u.test(char)) chars.add(char);
}

function scan(dir, extension) {
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || !extension.test(entry.name)) continue;
    const text = readFileSync(join(entry.parentPath, entry.name), "utf8");
    add(entry.name.endsWith(".json") ? JSON.stringify(JSON.parse(text)) : text);
  }
}

scan(resolve(src, "data"), /\.json$/);
scan(resolve(src, "game/ui"), /\.tsx?$/);
scan(resolve(src, "features"), /\.tsx$/);
add(readFileSync(resolve(root, "src/frontend/survival.html"), "utf8"));
const points = [...chars].sort((a, b) => a.codePointAt(0) - b.codePointAt(0));
const original = readFileSync(resolve(fontDir, "pixel-zh-full.woff2"));
const fullSubset = await subsetFont(original, points.join(""), { targetFormat: "woff2" });
const budget = 90_000;
const content = fullSubset.length < budget ? points : points.filter((char) => char.codePointAt(0) < 0x2e80);
const font = content === points ? fullSubset
  : await subsetFont(original, content.join(""), { targetFormat: "woff2" });
if (font.length >= budget) throw new Error("Pixel font subset is over 90 KB.");
writeFileSync(resolve(fontDir, "pixel-zh.woff2"), font);
const range = [];
for (let i = 0; i < points.length; i += 72) range.push(points.slice(i, i + 72).join(""));
writeFileSync(resolve(fontDir, "pixel-zh-characters.txt"), range.join("\n") + "\n");
console.log(JSON.stringify({ scannedCharacters: points.length, subsetCharacters: content.length,
  originalBytes: original.length, fullSubsetBytes: fullSubset.length, firstScreenBytes: font.length }, null, 2));
