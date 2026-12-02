import { dullSealRune, pedestalArt } from "./characterSprites.js";
import { point } from "./config.js";

export function createRendererPrimitives(deps, actionState) {
  const { ctx, gate, survivalViews, getState, castShadow, getTerrainHelpers } =
    deps;
  function rect(color, x, y, w, h) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }

  function sprite(art, x, y, mirror = false) {
    const left = Math.round(x) - art.anchorX;
    const top = Math.round(y) - art.anchorY;
    if (!mirror) {
      ctx.drawImage(art.image, left, top);
      return;
    }
    ctx.save();
    ctx.translate(2 * Math.round(x) + 1, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(art.image, left, top);
    ctx.restore();
  }

  function shadow(x, y, w) {
    castShadow(x, y + 3, w * 0.67, 3, 0.55);
    rect("#121c25", x - w / 2, y + 3, w, 3);
  }

  function altarDraw(a, i) {
    const { lit } = getState();
    const { flame } = getTerrainHelpers();
    const { x, y } = point(a.x, a.y);
    if (!inView(x, y)) return;
    const active = lit.has(a.sealId);
    castShadow(x, y + 3, 13, 4, 0.63);
    sprite(pedestalArt, x, y);
    sprite(active ? actionState.sealRunes[i] : dullSealRune, x, y - 4);
    if (active) flame(x, y - 15, a.color);
  }

  function gateDraw() {
    const { lit, tick } = getState();
    const { x, y } = point(gate.x, gate.y);
    for (let offset = -24; offset <= 24; offset += 48) {
      const postY = y + offset;
      castShadow(x, postY + 6, 11, 3, 0.6);
      rect("#171a27", x - 6, postY - 8, 13, 16);
      rect("#252938", x - 5, postY - 7, 11, 14);
      rect("#2f3448", x - 5, postY - 7, 3, 14);
      rect("#1c2030", x + 3, postY - 7, 3, 14);
      rect("#736077", x - 4, postY - 9, 9, 5);
      rect("#8f7c93", x - 4, postY - 9, 9, 1);
      rect("#4f4056", x - 4, postY - 5, 9, 1);
      rect("#b79ab0", x - 2, postY - 10, 5, 2);
      rect("#e0cde0", x - 2, postY - 10, 2, 1);
    }
    if (lit.size < 3) {
      const pulse = 0.5 + 0.5 * Math.sin(tick * 3.2);
      rect("#1b1624", x - 5, y - 23, 11, 48);
      rect("#2b2335", x - 4, y - 22, 9, 46);
      rect("#3a3048", x - 4, y - 22, 2, 46);
      for (let i = 0; i < 7; i++) {
        rect("#5f5480", x - 4, y - 17 + i * 6, 9, 1);
        rect("#877aa9", x - 4, y - 19 + i * 6, 9, 2);
        rect("#a89cc8", x - 4, y - 19 + i * 6, 9, 1);
        rect(i % 2 ? "#e7a8e4" : "#b4abfc", x, y - 20 + i * 6, 2, 3);
        ctx.globalAlpha = 0.25 + pulse * 0.3;
        rect("#fff4ff", x, y - 20 + i * 6, 1, 1);
        ctx.globalAlpha = 1;
      }
    }
  }

  function squashed(cx, cy, sx, sy, fn) {
    const transform = !(Math.abs(sx - 1) < 0.02 && Math.abs(sy - 1) < 0.02);
    if (transform) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(sx, sy);
      ctx.translate(-cx, -cy);
    }
    fn();
    if (transform) ctx.restore();
  }

  function drawBuildBounce(id, at, paint) {
    const { reducedMotion } = getState();
    const scale = !reducedMotion && survivalViews.buildScale(id);
    if (scale) squashed(at.x, at.y + 4, scale.scaleX, scale.scaleY, paint);
    else paint();
  }

  function inView(x, y, margin = 36) {
    const { camera } = getState();
    return (
      x > camera.x - margin &&
      x < camera.x + 384 + margin &&
      y > camera.y - margin &&
      y < camera.y + 224 + margin
    );
  }

  return {
    rect,
    sprite,
    shadow,
    altarDraw,
    gateDraw,
    squashed,
    drawBuildBounce,
    inView,
  };
}
