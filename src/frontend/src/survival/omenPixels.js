import { gap } from "../systems/omens/field.js";
import { activeSite } from "../systems/omens/investigation.js";
const ink = "#312c35";
const brass = "#e0ae63";
const teal = "#8ddac9";
const pale = "#f3dfaf";
const ringDirections = (half) =>
  Array.from({ length: half * 2 }, (_, i) => {
    const angle = (i * Math.PI) / half;
    return [Math.cos(angle), Math.sin(angle)];
  });
const sightRing = ringDirections(10);
const displayRing = ringDirections(4);
export function drawOmenField(run, ui, time, preview) {
  const j = run.survival?.omens;
  if (!j || !run.player) return;
  const ctx = run.ctx;
  ctx.save();
  ctx.translate(-run.camera.x, -run.camera.y);
  const rect = (x, y, w, h, c) => {
    ctx.fillStyle = c;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  };
  const line = (x, y, a, b, c) => {
    const n = Math.max(1, Math.ceil(Math.hypot(a - x, b - y)));
    for (let i = 0; i <= n; i++)
      rect(x + ((a - x) * i) / n, y + ((b - y) * i) / n, 1, 1, c);
  };
  const site = activeSite(j);
  const pulse = run.reducedMotion ? 0 : Math.floor(run.tick * 4) % 3;
  const pair = (p) => [p.x * 16 + 8, p.y * 16 + 8];
  for (const [d, f] of Object.entries(j.facilities)) {
    const [x, y] = pair(f);
    rect(x - 6, y + 3, 13, 3, ink);
    rect(x - 5, y + 2, 11, 2, brass);
    for (let n = 0; n < f.level; n++) rect(x - 4 + n * 4, y + 4, 2, 1, pale);
    if (d === "LeyLine" || d === "CloudQi") {
      const angle = site ? Math.atan2(site.y - f.y, site.x - f.x) : 0;
      const dx = site ? Math.cos(angle) : 1;
      const dy = site ? Math.sin(angle) : 0;
      if (d === "LeyLine") {
        rect(x - 4, y - 6, 9, 7, brass);
        rect(x - 5, y - 4, 11, 3, "#aa7044");
        rect(x - 2, y - 8, 5, 2, teal);
        rect(x + dx * (5 + pulse), y - 3 + dy * 4, 2, 2, pale);
      } else {
        rect(x, y - 10, 2, 13, brass);
        line(x, y - 9, x + dx * 7, y - 9 + dy * 4, ink);
        rect(x + dx * 6, y - 10 + dy * 4, 3, 2, brass);
        line(x, y - 6, x + dx * 7, y - 5 + dy * 3 + pulse, teal);
      }
    } else if (d === "Celestial") {
      rect(x - 6, y, 13, 2, pale);
      rect(x, y - 9, 2, 10, brass);
      line(x, y, x + Math.cos(time.fraction * Math.PI) * 6, y + 2, ink);
      rect(
        x + Math.cos((((site?.window ?? 0) + 0.5) / 3) * Math.PI) * 6,
        y + 2,
        1,
        2,
        teal,
      );
    } else {
      for (const [ox, oy] of sightRing)
        rect(x + 5 * ox, y - 4 + 5 * oy, 1, 2, teal);
      line(x - 4, y, x + 5, y - 8, brass);
      for (let i = 0; i < (site?.rune ?? 1); i++)
        rect(x - 3 + i * 3, y - 5, 1, 1, pale);
    }
  }
  if (site && j.field[site.id]) {
    const track = j.field[site.id].tracks[ui.domain];
    for (const [idx, p] of [site, site.decoy].entries()) {
      const [x, y] = pair(p);
      rect(x - 4, y - 2, 8, 5, "#827768");
      line(x - 2, y - 2, x + 1, y + 1, ink);
      if (idx === 0 && j.synergies.includes("StarVein")) {
        line(x - 4, y - 2, x + 1, y - 5, time.night ? teal : brass);
        rect(x + 1, y - 6, 2, 2, pale);
      }
      if (time.night) {
        const [wx, wy] =
          idx === 0 && site.water ? pair(site.water) : [x, y + 4];
        for (let i = 0; i < (idx ? (site.rune % 3) + 1 : site.rune); i++)
          rect(wx - 3 + 3 * i, wy + (pulse % 2), 2, 1, teal);
      } else if (time.window === site.window)
        line(x - 3, y - 2, x + 3, y, brass);
    }
    if (track && (ui.domain === "LeyLine" || ui.domain === "CloudQi")) {
      const x = run.player.x;
      const y = run.player.y - 13;
      const a = Math.atan2(site.y - ui.pos.y, site.x - ui.pos.x);
      if (ui.domain === "LeyLine") {
        const r = gap(ui.pos, site) < 8 ? 3 + pulse : 1;
        line(x - r, y, x, y - 2, pale);
        line(x, y - 2, x + r, y, brass);
        rect(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 2, 2, brass);
      } else {
        line(x, y, x + Math.cos(a) * 8, y + Math.sin(a) * 6 + pulse, teal);
      }
    }
  }
  if (j.looseStoneDay === j.day && !j.ledger.stoneTaken && site) {
    const [x, y] = pair(site);
    rect(x - 6, y + 3, 3, 2, pale);
  }
  const px = run.player.x;
  const py = run.player.y;
  if (time.season === "mild" && time.tree && !time.night)
    for (let i = 0; i < 3; i++)
      rect(px + 6 + i * 3 + pulse, py - 8 + i, 1, 1, pale);
  if (["mild", "monsoon"].includes(time.season) && time.water && !time.night)
    for (let i = 0; i < 3; i++)
      line(px - 11 + i * 3, py + 6, px - 9 + i * 3 + pulse, py + 5, teal);
  if (time.season === "winter" && time.water && time.night)
    rect(px + 8, py + 7, 3, 1, pale);
  if (
    ["winter", "monsoon"].includes(time.season) &&
    !time.night &&
    time.window !== 1
  )
    line(px, py + 3, px + (time.window === 0 ? -9 : 9), py + 6, ink);
  if (
    time.season === "summer" &&
    !time.night &&
    (time.rock || (!time.tree && time.window === 1))
  )
    for (let i = 0; i < 2; i++)
      line(px + 6 + i * 2, py + 3, px + 7 + i * 2, py - pulse, brass);
  const w = j.wind;
  if (w) {
    const scar = j.sites.find((p) => p.id === w.site);
    for (const p of w.phase === 3 ? w.route : [scar, scar.decoy]) {
      const [x, y] = pair(p);
      if (w.phase === 3) {
        for (let k = -5; k <= 5; k += 3) rect(x - 6, y + k, 13, 2, "#ba9766");
      } else
        for (let k = -4; k <= 4; k += 4)
          line(x + k, y + 3, x + k + 2 + pulse, y - 4, teal);
    }
  }
  if (j.display) {
    const [x, y] = pair(j.display);
    rect(x - 6, y, 13, 4, ink);
    rect(x - 4, y - 3, 9, 3, brass);
    if (j.restored)
      for (let i = 0; i < displayRing.length; i++) {
        const [ox, oy] = displayRing[i];
        rect(
          x + ox * 6,
          y - 2 + oy * 4,
          2,
          2,
          i < j.discoveries.length ? pale : "#7b684f",
        );
      }
  }
  if (preview) {
    const [x, y] = pair(preview.origin);
    ctx.strokeStyle = pale;
    ctx.strokeRect(x - 56 + 0.5, y - 56 + 0.5, 112, 112);
    for (const c of preview.cells) {
      const [cx, cy] = pair(c);
      if (c.mark === "shade" || c.mark === "screen") {
        line(cx - 4, cy - 4, cx + 4, cy + 4, brass);
        line(cx - 4, cy + 4, cx + 4, cy - 4, brass);
      } else {
        ctx.strokeStyle = teal;
        ctx.strokeRect(cx - 4 + 0.5, cy - 4 + 0.5, 8, 8);
      }
    }
  }
  ctx.restore();
  if (preview) {
    ctx.save();
    ctx.font = "9px monospace";
    const text = (preview.good ? "[+] " : "[x] ") + preview.reason;
    const w = Math.ceil(ctx.measureText(text).width);
    ctx.fillStyle = ink;
    ctx.fillRect(3, 3, w + 8, 15);
    ctx.fillStyle = pale;
    ctx.fillText(text, 7, 14);
    ctx.restore();
  }
}
