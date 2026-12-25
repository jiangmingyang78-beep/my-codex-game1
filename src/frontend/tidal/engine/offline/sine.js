// The tile hash multiplies sine by 43758.5453. A one-ulp difference in
// browser trig can cross a float32 boundary downstream. Reduce exact input
// doubles modulo pi/2 and evaluate the short series in fixed point.
const bits = 112n,
  one = 1n << bits;
const halfPi = 0x1921fb54442d18469898cc51701b8n; // pi/2, truncated to 112 fractional bits
const factorial = [1n];
for (let i = 1n; i <= 25n; i++) factorial.push(factorial.at(-1) * i);
const coeff = factorial.map((f, i) => (i & 2 ? -one : one) / f);
export function tileSine(x) {
  const scaled = BigInt(x * 2 ** 53) << 59n;
  const k = (scaled + (halfPi >> 1n)) / halfPi;
  const r = scaled - k * halfPi,
    r2 = (r * r) >> bits;
  const odd = !(k & 1n);
  let v = 0n;
  for (let j = odd ? 25 : 24; j >= 0; j -= 2) v = coeff[j] + ((v * r2) >> bits);
  if (odd) v = (v * r) >> bits;
  return Number(k & 2n ? -v : v) * 2 ** -112;
}
