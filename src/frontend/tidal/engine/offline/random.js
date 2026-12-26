// NumPy default_rng compatibility. Keep integer and floating draws interleaved:
// a 32-bit draw caches the upper word even across intervening uniform draws.
import { ki, wi, fi } from "./tables.js";
function seedWords(seed) {
  const mul = Math.imul,
    pool = [],
    words = [seed >>> 0, Math.floor(seed / 4294967296), 0, 0];
  let key = 0x43b0d7e5;
  function hash(x, mult) {
    x ^= key;
    key = mul(key, mult);
    x = mul(x, key);
    return (x ^ (x >>> 16)) >>> 0;
  }
  for (const x of words) pool.push(hash(x, 0x931e8875));
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++)
      if (i !== j) {
        const y =
          mul(0xca01f9dd, pool[j]) - mul(0x4973f715, hash(pool[i], 0x931e8875));
        pool[j] = (y ^ (y >>> 16)) >>> 0;
      }
  key = 0x8b51f9dd;
  const u32 = Array.from({ length: 8 }, (_, i) =>
    BigInt(hash(pool[i % 4], 0x58f38ded)),
  );
  return [0, 2, 4, 6].map((i) => u32[i] | (u32[i + 1] << 32n));
}
export function random(seed) {
  const [a, b, c, d] = seedWords(seed);
  const mask = (1n << 128n) - 1n,
    inc = ((((c << 64n) | d) << 1n) | 1n) & mask;
  let state = (inc + ((a << 64n) | b)) & mask,
    spare;
  function next() {
    state = (state * 47026247687942121848144207491837523525n + inc) & mask;
    const x = BigInt.asUintN(64, state ^ (state >> 64n)),
      r = state >> 122n;
    return BigInt.asUintN(64, (x >> r) | (x << (64n - r)));
  }
  next();
  const unit = () => Number(next() >> 11n) / 9007199254740992;
  function integer(n) {
    let product;
    do {
      let x = spare;
      if (x === undefined) {
        const v = next();
        x = Number(v & 0xffffffffn);
        spare = Number(v >> 32n);
      } else spare = undefined;
      product = x * n;
    } while (product >>> 0 < 4294967296 % n);
    return Math.floor(product / 4294967296);
  }
  function normal() {
    while (true) {
      const v = next(),
        i = Number(v & 255n),
        mag = Number((v >> 9n) & 0xfffffffffffffn);
      const x = (v & 256n ? -mag : mag) * wi[i];
      if (mag < ki[i]) return x;
      if (i === 0) {
        const r = 3.654152885361009;
        for (;;) {
          const xx = -0.2736612373297583 * Math.log1p(-unit()),
            yy = -Math.log1p(-unit());
          if (yy + yy > xx * xx) return mag & 256 ? -r - xx : r + xx;
        }
      }
      if ((fi[i - 1] - fi[i]) * unit() + fi[i] < Math.exp(-0.5 * x * x))
        return x;
    }
  }
  return { normal, integer, uniform: (l, h) => l + (h - l) * unit() };
}
