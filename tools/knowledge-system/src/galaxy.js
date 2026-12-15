import { createBlackHole } from "./blackHole.js";
import { armAngle, createDisk, HOME_RADIUS } from "./galacticDisk.js";
import { seededRandom } from "./orbits.js";

// An orthographic disc with a small roll in screen space. The same matrix
// projects the texture, the star volume, and both interactive landmarks.
export function galaxyFrame(cam) {
  const { width, height, yaw, pitch, zoom, panX, panY } = cam;
  const radius = Math.min(width * 0.49, height * 0.69) * zoom;
  const tilt = Math.sin(pitch);
  const cos = Math.cos(yaw), sin = Math.sin(yaw);
  const roll = -0.21, u = Math.cos(roll), v = Math.sin(roll);
  const a = (u * cos - v * tilt * sin) * radius;
  const b = (v * cos + u * tilt * sin) * radius;
  const c = (-u * sin - v * tilt * cos) * radius;
  const d = (-v * sin + u * tilt * cos) * radius;
  const x = width / 2 + panX, y = height / 2 + panY;
  const depth = radius * Math.cos(pitch);
  const point = (px, py, z = 0) => ({
    x: x + px * a + py * c + v * z * depth,
    y: y + px * b + py * d - u * z * depth,
  });
  const angle = armAngle(HOME_RADIUS);
  const home = point(HOME_RADIUS * Math.cos(angle), HOME_RADIUS * Math.sin(angle));
  return { matrix: [a, b, c, d, x, y], point, home, center: { x, y }, radius };
}

function starVolume() {
  const random = seededRandom("Emberwood / star volume");
  return Array.from({ length: 3400 }, (_, i) => {
    const r = 0.05 + random() * 0.88;
    const t = armAngle(r) + (i % 4) * Math.PI / 2 + (random() + random() - 1) * 0.62;
    const z = (random() + random() + random() - 1.5) * (0.08 + 0.16 * (1 - r) ** 5);
    return { x: r * Math.cos(t), y: r * Math.sin(t), z, size: 0.44 + 1.8 * random() ** 8 };
  });
}

function drawStars(ctx, frame, stars, seconds) {
  ctx.fillStyle = "#d8eeff";
  for (const star of stars) {
    const { x, y } = frame.point(star.x, star.y, star.z);
    const size = star.size;
    ctx.globalAlpha = 0.6 + 0.32 * Math.sin(seconds * 1.3 + star.x * 230);
    ctx.fillRect(x, y, size, size);
    if (size < 2.14) continue;
    ctx.globalAlpha *= 0.42;
    ctx.fillRect(x + 0.6, y - 5, 0.9, 12);
    ctx.fillRect(x - 4, y + 0.6, 10, 0.9);
  }
  ctx.globalAlpha = 1;
}

function annotate(ctx, button, pos, side, dir, distance, tint, cam) {
  const w = button.offsetWidth, h = button.offsetHeight;
  if (pos.y + dir * (distance + h) > cam.height || pos.y + dir * (distance + h) < 76) dir *= -1;
  const left = Math.max(6, Math.min(cam.width - w - 6, pos.x + side * distance - (side < 0 ? w : 0)));
  const endX = Math.max(left, Math.min(left + w, pos.x));
  const endY = pos.y + dir * distance;
  button.style.transform = `translate(${Math.round(left)}px, ${Math.round(endY - (dir < 0 ? h : 0))}px)`;
  const length = Math.hypot(endX - pos.x, distance);
  ctx.beginPath();
  ctx.moveTo(pos.x + (endX - pos.x) * 14 / length, pos.y + dir * distance * 14 / length);
  ctx.lineTo(endX, endY);
  ctx.strokeStyle = tint;
  ctx.stroke();
}

export function createGalaxyView() {
  const disc = createDisk(), hole = createBlackHole(), stars = starVolume();
  const homeButton = document.getElementById("home-star");
  const coreButton = document.getElementById("galactic-core");
  return (ctx, cam, state) => {
    const frame = galaxyFrame(cam);
    const { center, home, radius } = frame;
    const size = Math.max(12, radius * 0.039);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.save();
    ctx.transform(...frame.matrix);
    ctx.drawImage(disc, -1, -1, 2, 2);
    ctx.restore();
    drawStars(ctx, frame, stars, state.seconds);
    ctx.restore();
    const narrow = cam.width < 600;
    const coreSide = home.x > center.x ? -1 : 1;
    const homeDir = home.y < center.y ? -1 : 1;
    const visible = (p) => p.x >= 0 && p.y >= 0 && p.x <= cam.width && p.y <= cam.height;
    coreButton.hidden = !visible(center);
    homeButton.hidden = !visible(home);
    if (!coreButton.hidden) annotate(ctx, coreButton, center, coreSide, -homeDir, size + (narrow ? 32 : 54), "#ffc47baf", cam);
    ctx.drawImage(hole, center.x - 6 * size, center.y - 4 * size, size * 12, size * 8);
    if (!homeButton.hidden) {
      annotate(ctx, homeButton, home, -coreSide, homeDir, narrow ? 40 : 52, "#a0edffdd", cam);
      const glow = ctx.createRadialGradient(home.x, home.y, 1, home.x, home.y, 33);
      glow.addColorStop(0, "#ffffff");
      glow.addColorStop(0.16, "#ffcf6a");
      glow.addColorStop(0.34, "#ff983a72");
      glow.addColorStop(1, "#ff952000");
      ctx.fillStyle = glow;
      ctx.fillRect(home.x - 33, home.y - 33, 66, 66);
      ctx.beginPath();
      ctx.arc(home.x, home.y, 14, 0, Math.PI * 2);
      ctx.strokeStyle = "#d4f4ff";
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    return [
      { b: { kind: "galaxy", id: "black-hole" }, ...center, r: size * 1.45 },
      { b: { kind: "galaxy", id: "solar" }, ...home, r: 16 },
    ];
  };
}
