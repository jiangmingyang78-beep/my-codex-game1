// A magnified, illustrative silhouette. The far side of each disc band
// arcs over the shadow, while the near side crosses its lower edge.
import { seededRandom } from "./orbits.js";

export function createBlackHole() {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 800;
  const ctx = canvas.getContext("2d");
  const random = seededRandom("Emberwood / black hole");
  ctx.translate(600, 400);
  ctx.rotate(-0.23);
  const halo = ctx.createRadialGradient(0, 0, 95, 0, 0, 370);
  halo.addColorStop(0, "#fffcdd");
  halo.addColorStop(0.05, "#ffad4b");
  halo.addColorStop(0.19, "#dd5318a0");
  halo.addColorStop(0.5, "#99200742");
  halo.addColorStop(1, "#8e210000");
  ctx.fillStyle = halo;
  ctx.fillRect(-380, -380, 760, 760);

  function band(radius, width, color, opacity, front) {
    ctx.beginPath();
    if (front) {
      ctx.ellipse(0, 0, radius, radius * 0.156, 0, 0, Math.PI);
    } else {
      const h = 100 + (radius - 146) * 0.24;
      ctx.moveTo(-radius, 0);
      ctx.bezierCurveTo(-radius, -28, -128, -11, -104, -59);
      ctx.bezierCurveTo(-68, -h * 1.25, 70, -h * 1.25, 104, -59);
      ctx.bezierCurveTo(128, -11, radius, -28, radius, 0);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.globalAlpha = opacity;
    ctx.stroke();
  }
  const strands = Array.from({ length: 490 }, () => {
    const t = random();
    const color = t < 0.22 ? "#fff4b8" : t < 0.55 ? "#ff9c37" : "#e53c13";
    return [146 + t * 370, 0.9 + 4 * random(), color, (1 - t) ** 2 * random() * 0.32];
  });
  ctx.globalCompositeOperation = "lighter";
  for (const strand of strands) band(...strand, false);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#020104";
  ctx.beginPath();
  ctx.arc(0, 0, 100, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ffe9a8";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.globalCompositeOperation = "lighter";
  for (const strand of strands) band(...strand, true);
  return canvas;
}
