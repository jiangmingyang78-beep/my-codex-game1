const colorCache = new Map();
const WARM_SHIFT = [255, 238, 206];
const COOL_SHIFT = [22, 24, 46];
const COOL_SHADOW = [34, 30, 58];
const WARM_HIGHLIGHT = [255, 228, 184];
const OUTLINE_INK = [30, 29, 46];
const CARDINAL_OFFSETS = [
  [0, -1],
  [-1, 0],
  [1, 0],
  [0, 1],
];

export function parseColor(c) {
  let v = colorCache.get(c);
  if (v) return v;
  if (c[0] === "#") {
    const h =
      c.length === 4 ? c.slice(1).replace(/./g, (m) => m + m) : c.slice(1);
    v = [
      Number.parseInt(h.slice(0, 2), 16),
      Number.parseInt(h.slice(2, 4), 16),
      Number.parseInt(h.slice(4, 6), 16),
    ];
  } else {
    const m = c.match(/[\d.]+/g);
    v = [+m[0], +m[1], +m[2]];
  }
  colorCache.set(c, v);
  return v;
}

export const toHex = (v) =>
  `#${v
    .map((n) =>
      Math.max(0, Math.min(255, Math.round(n)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;

export function shiftColor(c, amt) {
  const v = Array.isArray(c) ? c : parseColor(c);
  const target = amt > 0 ? WARM_SHIFT : COOL_SHIFT;
  const t = Math.abs(amt);
  return mixColor(v, target, t);
}

export const mixColor = (a, b, t) => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

// Unified palette grade: gentle desaturation, cool shadows, warm highlights.
function gradeColor(v) {
  const lum = v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11;
  const k = lum / 255;
  let c = mixColor(v, [lum, lum, lum], 0.07);
  c = mixColor(c, COOL_SHADOW, (1 - k) * 0.12);
  return mixColor(c, WARM_HIGHLIGHT, k * k * 0.06);
}

function refineSprite(painter, width, height, outlineMap) {
  const data = painter.getImageData(0, 0, width, height);
  const px = data.data;
  const solid = (x, y) =>
    x >= 0 &&
    y >= 0 &&
    x < width &&
    y < height &&
    px[(y * width + x) * 4 + 3] > 0 &&
    !outlineMap[y * width + x];
  const out = new Uint8ClampedArray(px);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (!px[i + 3]) continue;
      let col;
      if (outlineMap[y * width + x]) {
        // Selective outline: a dark shade of the neighbouring body colour.
        let r = 0;
        let g = 0;
        let b = 0;
        let n = 0;
        for (let k = 0; k < CARDINAL_OFFSETS.length; k++) {
          const offset = CARDINAL_OFFSETS[k];
          const dx = offset[0];
          const dy = offset[1];
          if (solid(x + dx, y + dy)) {
            const j = ((y + dy) * width + x + dx) * 4;
            r += px[j];
            g += px[j + 1];
            b += px[j + 2];
            n++;
          }
        }
        col = n
          ? mixColor(shiftColor([r / n, g / n, b / n], -0.66), OUTLINE_INK, 0.4)
          : OUTLINE_INK;
      } else {
        const up = !solid(x, y - 1);
        const down = !solid(x, y + 1);
        const left = !solid(x - 1, y);
        const right = !solid(x + 1, y);
        let amt = (0.5 - y / height) * 0.1;
        if (up) amt += down ? 0.04 : 0.15;
        if (left && !right) amt += 0.06;
        if (down && !up) amt -= 0.17;
        if (right && !left) amt -= 0.08;
        amt = Math.max(-0.3, Math.min(0.26, Math.round(amt / 0.07) * 0.07));
        const rgb = [px[i], px[i + 1], px[i + 2]];
        col = gradeColor(amt ? shiftColor(rgb, amt) : rgb);
      }
      out[i] = col[0];
      out[i + 1] = col[1];
      out[i + 2] = col[2];
    }
  }
  data.data.set(out);
  painter.putImageData(data, 0, 0);
}

// refine: true = shade + selective outline from "o" cells, "pad" = also add a 1px outline ring.
export function pixelArt(
  pattern,
  palette,
  anchorX = 0,
  anchorY = 0,
  size = 0,
  refine = true,
) {
  const rows = pattern.trim().split(/\s+/);
  const width = Math.max(...rows.map((row) => row.length));
  const pad = refine === "pad" ? 1 : 0;
  const image = document.createElement("canvas");
  image.width = (size || width) + pad * 2;
  image.height = (size || rows.length) + pad * 2;
  const painter = image.getContext("2d", {
    willReadFrequently: Boolean(refine),
  });
  const offsetX = Math.floor((image.width - width) / 2);
  const offsetY = Math.floor((image.height - rows.length) / 2);
  const outlineMap = refine
    ? new Uint8Array(image.width * image.height)
    : undefined;
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      if (row[x] === ".") continue;
      painter.fillStyle = palette[row[x]];
      painter.fillRect(x + offsetX, y + offsetY, 1, 1);
      if (outlineMap && row[x] === "o")
        outlineMap[(y + offsetY) * image.width + x + offsetX] = 1;
    }
  }
  if (pad) {
    const solidPx = painter.getImageData(0, 0, image.width, image.height).data;
    for (let y = 0; y < image.height; y++) {
      for (let x = 0; x < image.width; x++) {
        if (solidPx[(y * image.width + x) * 4 + 3]) continue;
        for (let k = 0; k < CARDINAL_OFFSETS.length; k++) {
          const offset = CARDINAL_OFFSETS[k];
          const dx = offset[0];
          const dy = offset[1];
          const nx = x + dx;
          const ny = y + dy;
          if (
            nx >= 0 &&
            ny >= 0 &&
            nx < image.width &&
            ny < image.height &&
            solidPx[(ny * image.width + nx) * 4 + 3]
          ) {
            painter.fillStyle = "#1e1d2e";
            painter.fillRect(x, y, 1, 1);
            outlineMap[y * image.width + x] = 1;
            break;
          }
        }
      }
    }
  }
  if (refine) refineSprite(painter, image.width, image.height, outlineMap);
  return { image, anchorX: anchorX + pad, anchorY: anchorY + pad };
}
