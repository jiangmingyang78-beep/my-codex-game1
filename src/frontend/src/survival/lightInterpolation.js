import { lerp } from "../systems/survival/survivalNoise.ts";
import { clamp, dayStages } from "./config.js";

const blendStageColor = (from, to, field, blend) =>
  from[field].map((value, i) => lerp(value, to[field][i], blend));

export function createLightAt(DAY_SECONDS, getClock) {
  let lastLight;

  return function lightAt(seconds) {
    const { duskStart, nightStart } = getClock();
    if (
      lastLight?.seconds === seconds &&
      lastLight.duskStart === duskStart &&
      lastLight.nightStart === nightStart
    ) {
      return lastLight.value;
    }
    const elapsed = ((seconds % DAY_SECONDS) + DAY_SECONDS) % DAY_SECONDS;
    const step =
      elapsed < duskStart
        ? (4 * elapsed) / duskStart
        : elapsed < nightStart
          ? 4 + (2 * (elapsed - duskStart)) / (nightStart - duskStart)
          : 6 + (2 * (elapsed - nightStart)) / (DAY_SECONDS - nightStart);
    const index = Math.floor(step);
    const a = dayStages[index];
    const b = dayStages[(index + 1) % dayStages.length];
    const blend = clamp((step - index - 0.13) / 0.87, 0, 1);
    const ease = blend * blend * blend * (blend * (blend * 6 - 15) + 10);
    const value = {
      name: a.name,
      ambient: blendStageColor(a, b, "ambient", ease),
      sky: blendStageColor(a, b, "sky", ease),
      sx: lerp(a.sx, b.sx, ease),
      sy: lerp(a.sy, b.sy, ease),
      shade: lerp(a.shade, b.shade, ease),
      glow: lerp(a.glow, b.glow, ease),
    };
    lastLight = { seconds, duskStart, nightStart, value };
    return value;
  };
}
