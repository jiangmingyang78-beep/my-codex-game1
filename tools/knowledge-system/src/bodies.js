// Canvas drawing for individual bodies. Shading is lit from the Sun's
// screen position so planets show a day side and a night side.
import { project } from "./camera.js";

export function drawSun(ctx, sp, r, seconds) {
  const pulse = 1 + Math.sin(seconds * 1.7) * 0.04;
  const glow = ctx.createRadialGradient(sp.x, sp.y, r * 0.6, sp.x, sp.y, r * 4.2 * pulse);
  glow.addColorStop(0, "rgba(255,190,90,0.55)");
  glow.addColorStop(0.35, "rgba(255,120,40,0.16)");
  glow.addColorStop(1, "rgba(255,80,20,0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sp.x, sp.y, r * 4.2 * pulse, 0, Math.PI * 2);
  ctx.fill();
  const core = ctx.createRadialGradient(sp.x - r * 0.25, sp.y - r * 0.25, r * 0.1, sp.x, sp.y, r);
  core.addColorStop(0, "#fff6d8");
  core.addColorStop(0.5, "#ffc35a");
  core.addColorStop(1, "#f07a24");
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(sp.x, sp.y, r, 0, Math.PI * 2);
  ctx.fill();
}

function shadedDisc(ctx, p, r, color, light) {
  const lx = p.x + light.x * r * 0.45, ly = p.y + light.y * r * 0.45;
  const g = ctx.createRadialGradient(lx, ly, r * 0.08, p.x, p.y, r * 1.05);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.18, color);
  g.addColorStop(0.75, shade(color, 0.42));
  g.addColorStop(1, "#05070d");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
}

function shade(hex, k) {
  const n = Number.parseInt(hex.slice(1), 16);
  const ch = (v) => Math.round(v * k).toString(16).padStart(2, "0");
  return `#${ch(n >> 16)}${ch((n >> 8) & 255)}${ch(n & 255)}`;
}

function bands(ctx, p, r, colors) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = 0.28;
  const rows = colors.length * 3;
  for (let k = 0; k < rows; k++) {
    ctx.fillStyle = colors[k % colors.length];
    ctx.fillRect(p.x - r, p.y - r + (k / rows) * 2 * r, 2 * r, (2 * r) / rows / 1.6);
  }
  ctx.restore();
}

/** Ring sampled in the planet's tilted equatorial plane, split into back and front halves. */
function ringHalves(cam, planet) {
  const { ring } = planet.cfg;
  const t = (ring.tilt * Math.PI) / 180;
  const mid = planet.radius * (ring.inner + ring.outer) / 2;
  const center = project(cam, planet.pos);
  const back = [], front = [];
  for (let k = 0; k <= 72; k++) {
    const a = (k / 72) * Math.PI * 2;
    const q = project(cam, {
      x: planet.pos.x + Math.cos(a) * mid,
      y: planet.pos.y + Math.sin(a) * mid * Math.cos(t),
      z: planet.pos.z + Math.sin(a) * mid * Math.sin(t),
    });
    (q.depth < center.depth ? back : front).push(q, k);
  }
  return { back: runs(back), front: runs(front), width: planet.radius * (ring.outer - ring.inner) * center.s };
}

// Splits [point, index, point, index, ...] into contiguous polylines.
function runs(flat) {
  const out = [];
  let last = -2;
  for (let k = 0; k < flat.length; k += 2) {
    if (flat[k + 1] !== last + 1) out.push([]);
    out.at(-1).push(flat[k]);
    last = flat[k + 1];
  }
  return out;
}

function strokeRuns(ctx, list, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, width);
  ctx.globalAlpha = 0.55;
  for (const line of list) {
    ctx.beginPath();
    line.forEach((q, k) => (k ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

export function drawPlanet(ctx, cam, planet, p, sun) {
  const r = Math.max(2.5, planet.radius * p.s);
  const len = Math.hypot(sun.x - p.x, sun.y - p.y) || 1;
  const light = { x: (sun.x - p.x) / len, y: (sun.y - p.y) / len };
  const ring = planet.cfg.ring && ringHalves(cam, planet);
  if (ring) strokeRuns(ctx, ring.back, ring.width, planet.cfg.ring.color);
  shadedDisc(ctx, p, r, planet.cfg.color, light);
  if (planet.cfg.bands && r > 6) bands(ctx, p, r, planet.cfg.bands);
  if (ring) strokeRuns(ctx, ring.front, ring.width, planet.cfg.ring.color);
  return r;
}

export function drawMoon(ctx, moon, p, highlighted) {
  const r = Math.max(1.4, moon.radius * p.s);
  ctx.fillStyle = moon.kind === "module" ? "#7fa8ff" : highlighted ? "#ffe3a3" : "#cfd6e4";
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  return r;
}
