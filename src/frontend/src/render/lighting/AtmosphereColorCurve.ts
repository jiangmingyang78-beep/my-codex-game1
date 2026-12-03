const colors = [0x586789, 0xf1bd96, 0xfff4dc, 0xbf7773, 0x586789];
function mix(a: number, b: number, t: number) {
  let rgb = 0;
  for (let shift = 0; shift <= 16; shift += 8) {
    const x = (a >> shift) & 255;
    const y = (b >> shift) & 255;
    rgb |= Math.round(x + (y - x) * t) << shift;
  }
  return rgb;
}
export function atmosphere(
  day: number,
  climate: string,
  raid: boolean,
  flash: number,
) {
  const p = (((day % 1) + 1) % 1) * 4;
  const i = Math.floor(p);
  const f = p - i;
  let color = mix(colors[i], colors[i + 1], f * f * (3 - 2 * f));
  if (/snow|frost|winter|cold/i.test(climate))
    color = mix(color, 0x8cc5d1, 0.28);
  if (/heat|summer|hot/i.test(climate)) color = mix(color, 0xf6bc72, 0.24);
  if (/storm|thunder/i.test(climate)) color = mix(color, 0x596786, 0.45);
  if (raid)
    color = mix(color, 0xac4244, 0.42 * Math.max(0, 1 - Math.abs(p - 3)));
  return mix(color, 0xffffff, Math.max(0, Math.min(1, flash)));
}
