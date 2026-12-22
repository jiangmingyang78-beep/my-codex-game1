import {
  SURVIVAL_BIOMES,
  inOriginalMap,
} from "../systems/survival/survivalBiomes.ts";
import { SIZE } from "./config.js";
import { makeCanvas } from "./terrainSprites.js";

const lowGround = (world, x, y) => {
  const tile = world.peekTileMeta(x, y);
  return tile?.biomeId === 2 && tile.material === "mud";
};

function mudRow(world, x, y) {
  if (lowGround(world, x, y)) return y;
  if (lowGround(world, x, y - 1)) return y - 1;
  if (lowGround(world, x, y + 1)) return y + 1;
}

export function createBasinFogArt(ctx, peekTerrainTile, biomeAt) {
  let world;
  let lastX;
  let lastY;
  let revision;
  let obstacles;
  let strip;
  let texture;
  function locate(x, y) {
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        const tx = x + dx;
        const ty = y + dy;
        if (lowGround(world, tx, ty) && peekTerrainTile(tx, ty + 1) === 5) {
          const cells = [];
          for (let offset = -2; offset <= 2; offset++) {
            const nx = tx + offset;
            const ny = mudRow(world, nx, ty);
            if (ny !== undefined) cells.push([nx, ny, offset]);
          }
          if (cells.length >= 3) return cells;
        }
      }
  }
  function visible(camera) {
    const [x, y] = strip[0];
    return (
      x * SIZE <= camera.x + 390 &&
      (x + 5) * SIZE >= camera.x &&
      y * SIZE <= camera.y + 270 &&
      (y + 4) * SIZE >= camera.y
    );
  }

  return function drawBasinFog({
    seededWorld,
    player,
    camera,
    obstacleVersion,
  }) {
    const next = seededWorld?.chunkRevision();
    if (
      world !== seededWorld ||
      revision !== next ||
      obstacles !== obstacleVersion
    ) {
      world = seededWorld;
      revision = next;
      obstacles = obstacleVersion;
      strip = undefined;
      lastX = undefined;
      lastY = undefined;
    }
    if (!world) return;
    // Keep a visible strip anchored. A distant basin can replace it on arrival.
    if (!strip || !visible(camera)) {
      const x = Math.floor(player.x / SIZE);
      const y = Math.floor(player.y / SIZE);
      if (x === lastX && y === lastY) return;
      lastX = x;
      lastY = y;
      strip = undefined;
      const biome = inOriginalMap(x, y)
        ? biomeAt(x, y)
        : SURVIVAL_BIOMES[world.peekTileMeta(x, y)?.biomeId];
      if (biome?.floor !== 4) return;
      strip = locate(x, y);
    }
    if (!strip || !visible(camera)) return;
    if (!texture) {
      texture = makeCanvas(80, 12);
      const g = texture.getContext("2d");
      const gradient = g.createRadialGradient(40, 25, 2, 40, 25, 38);
      gradient.addColorStop(0, "rgba(154,173,171,0.28)");
      gradient.addColorStop(0.53, "rgba(134,154,152,0.16)");
      gradient.addColorStop(1, "rgba(134,154,152,0)");
      g.scale(1, 0.24);
      g.fillStyle = gradient;
      g.fillRect(0, 0, 80, 50);
    }
    for (const [tx, ty, offset] of strip) {
      ctx.drawImage(
        texture,
        (offset + 2) * SIZE,
        0,
        SIZE,
        12,
        tx * SIZE,
        ty * SIZE + 4,
        SIZE,
        12,
      );
    }
  };
}
