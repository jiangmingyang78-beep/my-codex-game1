export const isHeroSheetFile = (name) => /^[\w-]+\.(png|webp)$/.test(name);

export function heroSheetDimensions(bytes, file) {
  if (file.endsWith(".png")) {
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  }
  if (
    bytes.length < 25 ||
    bytes.toString("ascii", 0, 4) !== "RIFF" ||
    bytes.readUInt32LE(4) + 8 !== bytes.length ||
    bytes.toString("ascii", 8, 16) !== "WEBPVP8L" ||
    bytes.readUInt32LE(16) < 5 ||
    bytes.readUInt32LE(16) + 20 > bytes.length ||
    bytes[20] !== 0x2f
  )
    throw new Error("Expected a lossless WebP hero sheet");
  const bits = bytes.readUInt32LE(21);
  if (bits >>> 29) throw new Error("Unsupported lossless WebP version");
  return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
}
