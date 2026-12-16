import { SIZE } from "./config.js";

const WET_SEC = 1.6;
const DRY_SEC = 5.5;
const SEEK_RADIUS = 4;

export function createWetMudArt(ctx, { terrainTile, mainCampCircle }) {
  let world;
  let pair = [];
  let wetness = 0;
  let formattedWetness = -1;
  let shade = "";
  let lastSearch = "";
  let shelter;

  function exposed(x, y) {
    const dx = Math.max(x * SIZE - shelter.x, 0, shelter.x - (x + 1) * SIZE);
    const dy = Math.max(y * SIZE - shelter.y, 0, shelter.y - (y + 1) * SIZE);
    return dx * dx + dy * dy >= shelter.radius * shelter.radius;
  }

  function inMud(seededWorld, x, y) {
    const type = terrainTile(x, y);
    return (
      (type === 1 || type === 4) &&
      seededWorld.getTileMeta(x, y).material === "mud" &&
      exposed(x, y)
    );
  }

  function findPair(seededWorld, x, y) {
    let best = Number.POSITIVE_INFINITY;
    let nearest = [];
    for (let ty = y - SEEK_RADIUS; ty <= y + SEEK_RADIUS; ty++)
      for (let tx = x - SEEK_RADIUS; tx <= x + SEEK_RADIUS; tx++) {
        const distance = (tx - x) ** 2 + (ty - y) ** 2;
        if (distance >= best || !inMud(seededWorld, tx, ty)) continue;
        const neighbor = [
          [tx + 1, ty],
          [tx, ty + 1],
        ].find(([nx, ny]) => inMud(seededWorld, nx, ny));
        if (!neighbor) continue;
        nearest = [[tx, ty], neighbor];
        best = distance;
      }
    return nearest;
  }

  return {
    active: () => wetness > 0 && pair.length > 0,
    sync({ survival, seededWorld, player, weatherMods, phase, frameDt }) {
      if (survival !== world) {
        world = survival;
        pair = [];
        wetness = 0;
        lastSearch = "";
      }
      if (!survival || !seededWorld) return;
      const rain = weatherMods.particleKind === "rain";
      const dt = phase === "play" ? frameDt : 0;
      wetness = Math.max(
        0,
        Math.min(1, wetness + dt * (rain ? 1 / WET_SEC : -1 / DRY_SEC)),
      );
      if (!rain && wetness === 0) {
        if (pair.length) pair = [];
        lastSearch = "";
        return;
      }
      shelter = mainCampCircle();
      if (rain && pair.length === 0) {
        const x = Math.floor(player.x / SIZE);
        const y = Math.floor(player.y / SIZE);
        const cell = `${x},${y}`;
        if (cell !== lastSearch) {
          lastSearch = cell;
          pair = findPair(seededWorld, x, y);
        }
      }
    },
    draw(tx, ty, type) {
      if (
        !wetness ||
        !pair.length ||
        (type !== 1 && type !== 4) ||
        ((pair[0][0] !== tx || pair[0][1] !== ty) &&
          (pair[1][0] !== tx || pair[1][1] !== ty)) ||
        !exposed(tx, ty)
      )
        return;
      if (wetness !== formattedWetness) {
        formattedWetness = wetness;
        shade = `rgba(14, 22, 29, ${(wetness * 0.42).toFixed(3)})`;
      }
      ctx.fillStyle = shade;
      ctx.fillRect(tx * SIZE, ty * SIZE, SIZE, SIZE);
    },
  };
}
