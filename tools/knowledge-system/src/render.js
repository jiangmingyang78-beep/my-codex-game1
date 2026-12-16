// Draws one frame of the knowledge system and returns hit targets for picking.
import { drawMoon, drawPlanet, drawSun } from "./bodies.js";
import { project } from "./camera.js";

const STARS = Array.from({ length: 420 }, (_, k) => {
  const r = Math.sin(k * 12.9898) * 43758.5453;
  const u = r - Math.floor(r), v = (Math.sin(k * 78.233) * 12345.678) % 1;
  return { u, v: Math.abs(v), b: 0.25 + ((k * 7) % 10) / 14, size: k % 23 === 0 ? 1.6 : 0.8 };
});

export function background(ctx, cam) {
  const { width: w, height: h } = cam;
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, Math.max(w, h) * 0.75);
  g.addColorStop(0, "#0b1326");
  g.addColorStop(1, "#03050b");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  for (const s of STARS) {
    const x = (((s.u * w + cam.yaw * 60 + cam.panX) % w) + w) % w;
    const y = (((s.v * h + cam.pitch * 40 + cam.panY) % h) + h) % h;
    ctx.fillStyle = `rgba(220,230,255,${s.b})`;
    ctx.fillRect(x, y, s.size, s.size);
  }
}

function polyline(ctx, cam, path, color, width, alpha) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  path.forEach((pt, k) => {
    const q = project(cam, pt);
    k ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y);
  });
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawComet(ctx, c, p, sp, active) {
  const r = Math.max(1.5, c.radius * p.s);
  const dx = p.x - sp.x, dy = p.y - sp.y, len = Math.hypot(dx, dy) || 1;
  const tail = c.tail * p.s * (active ? 1.4 : 1);
  const tx = p.x + (dx / len) * tail, ty = p.y + (dy / len) * tail;
  const g = ctx.createLinearGradient(p.x, p.y, tx, ty);
  g.addColorStop(0, active ? "rgba(160,255,230,0.9)" : "rgba(140,220,255,0.6)");
  g.addColorStop(1, "rgba(140,220,255,0)");
  ctx.strokeStyle = g;
  ctx.lineWidth = r * 1.6;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.lineTo(tx, ty);
  ctx.stroke();
  ctx.fillStyle = "#e9fbff";
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  return r;
}

function label(ctx, text, x, y, color, font) {
  ctx.font = font;
  ctx.fillStyle = "rgba(3,5,11,0.65)";
  const w = ctx.measureText(text).width;
  ctx.fillRect(x - w / 2 - 4, y - 11, w + 8, 15);
  ctx.fillStyle = color;
  ctx.fillText(text, x - w / 2, y);
}

const short = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

/** state: { seconds, selected, hovered, matches:Set<id>, links:string[] } */
export function drawScene(ctx, cam, system, state) {
  const sp = project(cam, system.sun.pos);
  for (const p of system.planets) {
    const on = state.selected === p || state.selected?.parent === p;
    polyline(ctx, cam, p.path, p.cfg.color, on ? 1.6 : 1, on ? 0.75 : 0.22);
  }
  const focusComet = [state.selected, state.hovered].find((b) => b?.kind === "repo");
  if (focusComet) polyline(ctx, cam, focusComet.path, "#8fe9ff", 1, 0.45);

  const items = system.all.map((b) => ({ b, p: project(cam, b.pos) })).sort((m, n) => m.p.depth - n.p.depth);
  const hits = [];
  for (const { b, p } of items) {
    let r;
    if (b.kind === "sun") drawSun(ctx, p, (r = b.radius * p.s), state.seconds);
    else if (b.kind === "planet") r = drawPlanet(ctx, cam, b, p, sp);
    else if (b.kind === "repo") r = drawComet(ctx, b, p, sp, b === focusComet);
    else if (b.kind === "commit") {
      r = Math.max(1, b.radius * p.s);
      ctx.fillStyle = state.matches.has(b.id) || b === state.selected ? "#ffd27a" : `rgba(214,170,120,${0.3 + b.glow * 0.7})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fill();
    } else r = drawMoon(ctx, b, p, state.matches.has(b.id) || state.links.includes(b.id));
    hits.push({ b, x: p.x, y: p.y, r, depth: p.depth });
  }

  const at = (id) => project(cam, system.anchor.get(id).pos);
  if (state.selected && state.links.length) {
    const from = project(cam, state.selected.pos);
    ctx.setLineDash([4, 5]);
    for (const id of state.links) {
      const to = at(id);
      ctx.strokeStyle = "rgba(255,210,122,0.7)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.quadraticCurveTo((from.x + to.x) / 2, Math.min(from.y, to.y) - 60, to.x, to.y);
      ctx.stroke();
    }
    ctx.setLineDash([]);
  }

  for (const h of hits) {
    const { b } = h;
    if (b.kind === "planet") label(ctx, b.cfg.name, h.x, h.y - h.r - 8, "#e8eefc", "600 12px system-ui");
    else if (b.kind === "sun") label(ctx, "Emberwood", h.x, h.y + h.r + 18, "#ffd9a0", "600 13px system-ui");
    else if ((b.kind === "doc" || b.kind === "module") && (b.expanded || state.matches.has(b.id)))
      label(ctx, short(b.kind === "doc" ? b.item.title : b.item.name, 34), h.x, h.y - h.r - 5, "#cfd8ea", "11px system-ui");
  }
  for (const b of [state.hovered, state.selected]) {
    const h = b && hits.find((x) => x.b === b);
    if (!h) continue;
    ctx.strokeStyle = b === state.selected ? "#ffd27a" : "rgba(255,255,255,0.6)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(h.x, h.y, h.r + 5, 0, Math.PI * 2);
    ctx.stroke();
  }
  return hits;
}

/** Closest hit whose disc (plus a small margin) contains the pointer. */
export function pick(hits, x, y) {
  let best = null;
  for (const h of hits) {
    const d = Math.hypot(h.x - x, h.y - y);
    if (d <= h.r + 6 && (!best || d < best.d)) best = { b: h.b, d };
  }
  return best?.b ?? null;
}
