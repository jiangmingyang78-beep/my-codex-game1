// Convert one mono 22050 Hz U8 clip at a time. Keep Base64 inline in soundBank.
// node tools/survival-pcm.mjs encode < clip.u8
// node tools/survival-pcm.mjs decode < clip.b64 > clip.u8
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export function encodePcm(samples) {
  const deltas = Buffer.alloc(samples.length);
  let previous = 0;
  for (const [i, sample] of samples.entries()) {
    deltas[i] = (sample - previous) & 255;
    previous = sample;
  }
  return deltas.toString("base64");
}

export function decodePcm(base64) {
  const samples = Buffer.from(base64, "base64");
  for (let i = 1; i < samples.length; i++) {
    samples[i] = (samples[i] + samples[i - 1]) & 255;
  }
  return samples;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const mode = process.argv[2];
  if (mode === "encode") console.log(encodePcm(readFileSync(0)));
  else if (mode === "decode") process.stdout.write(decodePcm(readFileSync(0, "utf8")));
  else throw new Error("Usage: node tools/survival-pcm.mjs encode|decode < input");
}
