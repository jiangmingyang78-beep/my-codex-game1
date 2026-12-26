// Operations used in world.py. All macro fields stay float64 until tile export.
export const clip = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export function even(x) {
  const n = Math.floor(x);
  return x - n === 0.5 ? n + (n & 1) : Math.round(x);
}
export function gaussian(input, w, sigma, single = false) {
  const radius = Math.floor(sigma * 4 + 0.5),
    kernel = [];
  let sum = 0;
  for (let k = 0; k <= radius; k++) {
    const c = Math.exp((-0.5 * k * k) / (sigma * sigma));
    kernel.push(c);
    sum += k ? 2 * c : c;
  }
  for (let k = 0; k <= radius; k++) kernel[k] /= sum;
  const h = input.length / w;
  for (const [count, stride, lines, step] of [
    [h, w, w, 1],
    [w, 1, h, w],
  ]) {
    const output = single
      ? new Float32Array(input.length)
      : new Float64Array(input.length);
    const line = new Float64Array(count + 2 * radius);
    for (let j = 0; j < lines; j++) {
      for (let i = -radius; i < count + radius; i++) {
        const p = i < 0 ? -1 - i : i >= count ? 2 * count - 1 - i : i;
        line[i + radius] = input[j * step + p * stride];
      }
      for (let i = 0; i < count; i++) {
        const p = i + radius;
        let v = line[p] * kernel[0];
        for (let k = radius; k > 0; k--)
          v += (line[p - k] + line[p + k]) * kernel[k];
        output[j * step + i * stride] = v;
      }
    }
    input = output;
  }
  return input;
}
// Cubic interpolation of the four original layers. Boundary samples are
// mirrored at the spline endpoints after world.py's coordinate modulo.
let coeff
export async function initLayers(url){
 if(coeff)return
 const response=await fetch(url+"tidal/topography.f64")
 const data=await response.arrayBuffer()
 if(!response.ok||data.byteLength!==4*10201*8)throw Error("Invalid relief data")
 coeff=new Float64Array(data)
for (const step of [101, 1]) {
  const c = new Float64Array(101),
    tmp = new Float64Array(101);
  for (let j = 0; j < 404; j++) {
    const start =
      step === 101 ? Math.floor(j / 101) * 10201 + (j % 101) : j * 101;
    for (let i = 0; i < 101; i++) {
      const left = i === 100 ? 2 : 1;
      const pivot = 4 - (i ? left * c[i - 1] : 0);
      c[i] = (i === 0 ? 2 : 1) / pivot;
      tmp[i] =
        (6 * coeff[start + i * step] - (i ? left * tmp[i - 1] : 0)) / pivot;
    }
    for (let i = 100; i >= 0; i--)
      coeff[start + i * step] =
        tmp[i] - (i < 100 ? c[i] * coeff[start + (i + 1) * step] : 0);
  }
}
}
function cubic(t) {
  const j = Math.floor(t),
    a = t - j,
    b = 1 - a;
  return [
    [Math.abs(j - 1), j, j + 1, 100 - Math.abs(98 - j)],
    [
      (b * b * b) / 6,
      2 / 3 - (a * a * (2 - a)) / 2,
      2 / 3 - (b * b * (2 - b)) / 2,
      (a * a * a) / 6,
    ],
  ];
}
export function sampler(seed, w, h) {
  const X = Array.from({ length: w }, (_, x) =>
    cubic((x * 1.88 + seed * 5) % 100),
  );
  const Y = Array.from({ length: h }, (_, y) =>
    cubic((y * 2.14 + seed * 7) % 100),
  );
  return (layer, x, y) => {
    const [xs, wx] = X[x],
      [ys, wy] = Y[y];
    let v = 0;
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 4; i++)
        v += coeff[layer * 10201 + ys[j] * 101 + xs[i]] * wy[j] * wx[i];
    return v / [20, 8, 60, 50][layer];
  };
}
// Exact Euclidean distance via two passes of the lower envelope of parabolas.
export function distance(mask, w, target = 1) {
  const h = mask.length / w,
    out = new Float64Array(mask.length),
    max = Math.max(w, h);
  const pos = new Int32Array(max),
    cuts = new Float64Array(max + 1),
    line = new Float64Array(max);
  let any = false;
  for (let i = 0; i < mask.length; i++)
    if (+mask[i] === target) any = true;
    else out[i] = 1e12;
  if (!any) return out.map((_, i) => Math.hypot(i % w, 1 + Math.floor(i / w)));
  for (const [count, stride, lines, step] of [
    [h, w, w, 1],
    [w, 1, h, w],
  ]) {
    for (let i = 0; i < lines; i++) {
      let k = 0;
      pos[0] = 0;
      cuts[0] = -Infinity;
      cuts[1] = Infinity;
      for (let j = 0; j < count; j++) line[j] = out[i * step + j * stride];
      for (let j = 1; j < count; j++) {
        let s;
        while (true) {
          const p = pos[k];
          s = (line[j] + j * j - (line[p] + p * p)) / (2 * (j - p));
          if (s > cuts[k]) break;
          k--;
        }
        pos[++k] = j;
        cuts[k] = s;
        cuts[k + 1] = Infinity;
      }
      k = 0;
      for (let j = 0; j < count; j++) {
        while (cuts[k + 1] < j) k++;
        const p = pos[k];
        out[i * step + j * stride] = line[p] + (j - p) ** 2;
      }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] = Math.sqrt(out[i]);
  return out;
}
