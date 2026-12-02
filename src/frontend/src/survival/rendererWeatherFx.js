import { shoreMaterial } from "../game/textures/survivalShoreArt.ts";
import { COAL_VEIN } from "../systems/survival/survivalBiomes.ts";
import { SIZE, easeOut } from "./config.js";

const impactDirections = Array.from({ length: 32 }, (_, index) => {
  const pass = index >> 4;
  const angle = ((index & 15) * Math.PI) / 8 + pass * 0.2;
  return [Math.cos(angle), Math.sin(angle)];
});

export function createRendererWeatherFx(deps, links) {
  const { ctx, rainArt, getState, containsTile, terrainTile, biomeAt } = deps;
  function drawImpactRings() {
    const { impactRings, reducedMotion } = getState();
    for (const ring of impactRings) {
      const k = ring.age / 0.28;
      const fade = 1 - k;
      const radius = reducedMotion
        ? 9
        : 4 + easeOut(k) * (11 + ring.power * 17);
      for (let pass = 0; pass < 2; pass++) {
        const r = radius - pass * 3.5;
        if (r < 2) continue;
        ctx.globalAlpha = (pass ? 0.45 : 1) * fade * fade;
        for (let i = 0; i < 16; i++) {
          const [cos, sin] = impactDirections[pass * 16 + i];
          const odd = i % 2;
          const accent = i % 4 === 0;
          const edge = r + odd * 1.4;
          const x = ring.x + cos * edge;
          const y = ring.y + sin * edge * 0.72;
          links.rect(
            ring.color,
            x,
            y,
            odd || pass ? 1 : 2,
            1 + (accent && !pass),
          );
          if (!reducedMotion && ring.age < 0.05 && accent)
            links.rect("#fff3cd", x, y, 1, 1);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  function landRain(screenX, screenY) {
    const { camera } = getState();
    const x = screenX + camera.x;
    const y = screenY + camera.y;
    const tx = Math.floor(x / SIZE);
    const ty = Math.floor(y / SIZE);
    if (!containsTile(tx, ty)) return;
    const tile = terrainTile(tx, ty);
    const surface =
      tile === 5
        ? "water"
        : [3, 6, 7, COAL_VEIN].includes(tile)
          ? "rock"
          : shoreMaterial(biomeAt(tx, ty), tile);
    rainArt.land(x, y, surface);
  }

  return { drawImpactRings, landRain };
}
