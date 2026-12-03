// Bake each frame independently. Opaque terrain continues across its edge.
export function normals(image: ImageData, solid: boolean) {
  const { width: w, height: h, data: p } = image;
  const out = new ImageData(w, h);
  const height = new Float32Array(w * h);
  const distance = new Uint16Array(w * h);
  for (let i = 0; i < distance.length; i++) {
    const x = i % w;
    const y = Math.floor(i / w);
    distance[i] =
      p[i * 4 + 3] === 0
        ? 0
        : Math.min(
            x ? distance[i - 1] + 1 : solid ? 255 : 1,
            y ? distance[i - w] + 1 : solid ? 255 : 1,
          );
  }
  for (let i = distance.length - 1; i >= 0; i--) {
    const x = i % w;
    const y = Math.floor(i / w);
    distance[i] = Math.min(
      distance[i],
      x + 1 < w ? distance[i + 1] + 1 : solid ? 255 : 1,
      y + 1 < h ? distance[i + w] + 1 : solid ? 255 : 1,
    );
    const k = i * 4;
    height[i] =
      ((Math.min(3, distance[i]) * 0.45 +
        (p[k] * 0.2126 + p[k + 1] * 0.7152 + p[k + 2] * 0.0722) / 255) *
        p[k + 3]) /
      255;
  }
  const at = (x: number, y: number) =>
    height[
      Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))
    ];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const k = (y * w + x) * 4;
      let nx = 0;
      let ny = 0;
      for (let j = -1; j <= 1; j++) {
        const weight = j === 0 ? 2 : 1;
        nx += (weight * (at(x - 1, y + j) - at(x + 1, y + j))) / 4;
        ny += (weight * (at(x + j, y + 1) - at(x + j, y - 1))) / 4;
      }
      const strength = 127 / Math.hypot(nx, ny, 1);
      out.data[k] = 128 + nx * strength;
      out.data[k + 1] = 128 + ny * strength;
      out.data[k + 2] = 128 + strength;
      out.data[k + 3] = p[k + 3];
    }
  return out;
}
