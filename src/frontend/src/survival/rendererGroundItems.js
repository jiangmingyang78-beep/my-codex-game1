import { ripeCrop } from "../systems/survival/plantSystem.ts";
import { lerp } from "../systems/survival/survivalNoise.ts";
import { DROP_TIME, clamp, easeOut } from "./config.js";
import { groundPileItemKinds } from "./groundPileKinds.js";
import { itemArt } from "./itemSprites.js";
import { makeCanvas } from "./terrainSprites.js";
import { tilePoint } from "./worldMap.js";

const plotSoilArt = [false, true].map((wet) => {
  const canvas = makeCanvas(16, 16);
  const g = canvas.getContext("2d");
  g.fillStyle = "#302732";
  g.fillRect(0, 0, 16, 16);
  g.fillStyle = wet ? "#57413a" : "#79533e";
  g.fillRect(1, 2, 14, 12);
  for (let row = 4; row <= 12; row += 4) {
    g.fillStyle = "#382b2b";
    g.fillRect(2, row, 12, 1);
    g.fillStyle = wet ? "#71625a" : "#946f50";
    g.fillRect(3, row + 1, 8, 1);
    if (wet) {
      g.fillStyle = "#7f7c6b";
      g.fillRect(11, row + 1, 2, 1);
    }
  }
  return canvas;
});

// Thrown item arc: gravity, damped bounces, landing cushion (returns height and squash).
export function bounceArc(t, v0, g = 560, restitution = 0.42) {
  let time = t;
  let v = v0;
  for (let n = 0; n < 4; n++) {
    const flight = (2 * v) / g;
    if (time < flight)
      return { z: v * time - 0.5 * g * time * time, since: -1 };
    time -= flight;
    v *= restitution;
    if (time < 0.07 && n < 3) return { z: 0, since: time };
  }
  return { z: 0, since: -1 };
}
export function createRendererGroundItems(deps, links) {
  const { ctx, getState, getTerrainHelpers, getDropMotion } = deps;
  function drawPlots() {
    const { wheatStages } = getTerrainHelpers();
    for (const [id, plot] of links.visibleSurvivalCells().plots) {
      const { x, y } = tilePoint(id);
      if (!links.inView(x, y)) continue;
      const left = x - 8;
      const top = y - 8;
      ctx.drawImage(plotSoilArt[Number(plot.water > 0)], left, top);
      if (!plot.crop) continue;
      const stage = ripeCrop(plot)
        ? 3
        : plot.growth >= 15
          ? 2
          : plot.growth >= 6
            ? 1
            : 0;
      ctx.drawImage(wheatStages[stage], left, top);
    }
  }

  function drawGroundItems() {
    const { survival, tick } = getState();
    const dropMotion = getDropMotion();
    for (const [key, pile] of links.visibleSurvivalCells().piles) {
      const { x, y } = tilePoint(key);
      if (!links.inView(x, y)) continue;
      const motion = dropMotion.get(pile);
      const age = motion ? survival.age - motion.age : 0;
      const items = groundPileItemKinds(pile.items);
      const itemCount = items.length;
      const settled = !motion || age >= DROP_TIME + 0.6;
      const slide = settled
        ? 0
        : easeOut(clamp(age / (DROP_TIME * 1.05), 0, 1));
      const roll =
        !settled && age > DROP_TIME
          ? Math.exp(-(age - DROP_TIME) * 9) *
            Math.sin((age - DROP_TIME) * 22) *
            1.5
          : 0;
      ctx.globalAlpha = 0.55;
      links.rect(
        "#0d1618",
        x - Math.min(7, itemCount * 3 + 1),
        y + 3,
        Math.min(14, itemCount * 6 + 2),
        2,
      );
      ctx.globalAlpha = 1;
      const landingY = y - 9;
      const moving = !settled && itemCount > 0;
      const startX = moving ? motion.x - 6 : 0;
      const startY = moving ? motion.y - 9 : 0;
      for (let i = 0; i < itemCount; i++) {
        const row = Math.floor(i / 3);
        const columns = Math.min(3, itemCount - row * 3);
        const dx = ((i % 3) - (columns - 1) / 2) * 8;
        const finalX = x + dx - 6;
        const finalY = landingY - row * 8;
        let ix = finalX;
        let iy = finalY;
        let sx = 1;
        let sy = 1;
        if (moving) {
          ix = lerp(startX, finalX, slide) + roll * (i % 2 ? 1 : -1);
          iy = lerp(startY, finalY, slide);
          const arc = bounceArc(Math.max(0, age), 88 + i * 6);
          iy -= arc.z;
          if (arc.since >= 0) {
            const k = 1 - arc.since / 0.07;
            sx = 1 + 0.2 * k;
            sy = 1 - 0.2 * k;
          } else if (arc.z > 2) {
            sx = 0.92;
            sy = 1.1;
          }
        } else iy -= Math.floor(tick * 4 + i) % 2;
        const art = itemArt[items[i]];
        const ax = ix + 6;
        const ay = iy + 9;
        if (sx === 1 && sy === 1) links.sprite(art, ax, ay);
        else {
          const w = art.image.width;
          const h = art.image.height;
          ctx.drawImage(
            art.image,
            Math.round(ax - art.anchorX * sx),
            Math.round(ay - art.anchorY * sy + (h - art.anchorY) * (1 - sy)),
            Math.round(w * sx),
            Math.round(h * sy),
          );
        }
      }
    }
  }

  return { drawPlots, drawGroundItems };
}
