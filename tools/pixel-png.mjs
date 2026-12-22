import { crc32, inflateSync } from "node:zlib";
import { ok } from "node:assert/strict";

function paeth(a, b, c) {
  const p = a + b - c;
  const x = Math.abs(p - a), y = Math.abs(p - b), z = Math.abs(p - c);
  return x <= y && x <= z ? a : y <= z ? b : c;
}

// Static non-interlaced PNG. Reject unsupported encodings before counting pixels.
export function decodePNG(bytes) {
  ok(bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a", "bad PNG signature");
  const parts = [];
  let header, palette, key, end;
  for (let i = 8; i < bytes.length;) {
    const size = bytes.readUInt32BE(i);
    const tag = bytes.toString("ascii", i + 4, i + 8);
    const next = i + size + 12;
    ok(next <= bytes.length && crc32(bytes.subarray(i + 4, next - 4)) === bytes.readUInt32BE(next - 4), "bad PNG chunk");
    const data = bytes.subarray(i + 8, next - 4);
    if (!header) {
      ok(tag === "IHDR" && size === 13, "missing IHDR");
      header = data;
    } else if (tag === "IDAT") parts.push(data);
    else if (tag === "PLTE") palette = data;
    else if (tag === "tRNS") key = data;
    else if (tag === "IEND") end = size === 0 && next === bytes.length;
    else ok(tag !== "acTL" && /^[a-z]/.test(tag), "unsupported PNG chunk " + tag);
    i = next;
  }
  ok(end && parts.length, "incomplete PNG");
  const w = header.readUInt32BE(), h = header.readUInt32BE(4);
  const depth = header[8], type = header[9];
  const channels = [1, 0, 3, 1, 2, 0, 4][type];
  ok(w && h && w * h <= 16777216, "expected 1..16M pixels");
  ok(channels && (depth === 8 || ([0, 3].includes(type) && [1, 2, 4].includes(depth)))
    && !header.subarray(10).some(Boolean), "export static non-interlaced 8-bit PNG");
  ok(!key || (type === 3 ? key.length <= palette?.length / 3 :
    [0, 2].includes(type) && key.length === channels * 2), "bad transparency key");
  const stride = Math.ceil(w * channels * depth / 8);
  const length = (stride + 1) * h;
  const raw = inflateSync(Buffer.concat(parts), { maxOutputLength: length });
  ok(raw.length === length, "wrong scanline length");
  const rgba = Buffer.alloc(w * h * 4);
  let pos = 0;
  for (let y = 0; y < h; y++) {
    const start = y * (stride + 1) + 1;
    const filter = raw[start - 1];
    ok(filter <= 4, "invalid PNG filter");
    for (let j = 0; j < stride; j++) {
      const i = start + j;
      const left = j >= channels ? raw[i - channels] : 0;
      const up = y ? raw[i - stride - 1] : 0;
      const corner = y && j >= channels ? raw[i - stride - 1 - channels] : 0;
      if (filter === 1) raw[i] += left;
      if (filter === 2) raw[i] += up;
      if (filter === 3) raw[i] += (left + up) >> 1;
      if (filter === 4) raw[i] += paeth(left, up, corner);
    }
    for (let x = 0; x < w; x++) {
      const i = start + Math.floor(x * channels * depth / 8);
      const mask = (1 << depth) - 1;
      const v = (raw[i] >> (8 - depth - x * depth % 8)) & mask;
      if (type === 3) {
        ok(palette && v * 3 + 2 < palette.length, "invalid palette index");
        palette.copy(rgba, pos, 3 * v, 3 * v + 3);
        rgba[pos + 3] = key?.[v] ?? 255;
      } else {
        if (type === 0 || type === 4) rgba.fill(v * 255 / mask, pos, pos + 3);
        else raw.copy(rgba, pos, i, i + 3);
        const clear = key && key.readUInt16BE() === v && (type === 0 ||
          (key.readUInt16BE(2) === raw[i + 1] && key.readUInt16BE(4) === raw[i + 2]));
        rgba[pos + 3] = type >= 4 ? raw[i + channels - 1] : clear ? 0 : 255;
      }
      pos += 4;
    }
  }
  return { w, h, rgba, type };
}
