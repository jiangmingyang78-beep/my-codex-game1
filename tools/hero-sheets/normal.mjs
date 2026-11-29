import { ENVIRONMENT_PALETTE } from "./palette.mjs";
import { createLayer } from "./png.mjs";

/** Bevel the diffuse silhouette and raised color blocks along the vertical axis. */
export function buildNormalMap(diffuse) {
  const normal = createLayer(diffuse.w, diffuse.h);
  const heightAt = (x, y) => {
    const [r, , , alpha] = diffuse.get(x, y);
    if (!alpha) return 0;
    if (r === ENVIRONMENT_PALETTE.outline[0]) return 1;
    return r > 190 ? 3 : 2;
  };

  for (let y = 0; y < diffuse.h; y++) {
    for (let x = 0; x < diffuse.w; x++) {
      if (!heightAt(x, y)) continue;
      const slope = (heightAt(x, y + 1) - heightAt(x, y - 1)) * 0.32;
      const length = Math.hypot(slope, 1);
      // A neutral X component allows Phaser to reuse the normal map when flipX changes.
      normal.set(x, y, [
        128,
        Math.round(127.5 * (1 + slope / length)),
        Math.round(127.5 * (1 + 1 / length)),
        255,
      ]);
    }
  }
  return normal;
}
