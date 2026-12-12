import { shoreMaterial } from "../game/textures/survivalShoreArt.ts";
import { COAL_VEIN } from "../systems/survival/survivalBiomes.ts";
import { dullSealRune, pedestalArt } from "./characterSprites.js";
import { SIZE, clamp, easeOut, point } from "./config.js";
import { drawMythWeather } from "./mythPixels.js";
import { drawProjectileEdgeCues } from "./projectileEdgeCue.js";

const impactDirections = Array.from({ length: 32 }, (_, index) => {
  const pass = index >> 4;
  const angle = ((index & 15) * Math.PI) / 8 + pass * 0.2;
  return [Math.cos(angle), Math.sin(angle)];
});

export function createRendererPrimitives(deps, actionState) {
  const { ctx, gate, survivalViews, getState, castShadow, getTerrainHelpers } =
    deps;
  function rect(color, x, y, w, h) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), w, h);
  }

  function sprite(art, x, y, mirror = false) {
    const snappedX = Math.round(x);
    const left = snappedX - art.anchorX;
    const top = Math.round(y) - art.anchorY;
    if (!mirror) {
      ctx.drawImage(art.image, left, top);
      return;
    }
    ctx.save();
    ctx.translate(2 * snappedX + 1, 0);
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
    const { x, y } = point(a.x, a.y);
    if (!inView(x, y)) return;
    const active = lit.has(a.sealId);
    castShadow(x, y + 3, 13, 4, 0.63);
    sprite(pedestalArt, x, y);
    sprite(active ? actionState.sealRunes[i] : dullSealRune, x, y - 4);
    if (active) {
      const { flame } = getTerrainHelpers();
      flame(x, y - 15, a.color);
    }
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

export function createRendererScreen(deps, links) {
  const {
    ctx,
    canvas,
    survivalViews,
    weatherRenderer,
    target,
    drawMini,
    resetMiniClock,
  } = deps;
  function drawScreenEffects(
    weatherMods,
    phase,
    frameDt,
    reducedMotion,
    survival,
    camera,
    mode,
    flash,
    clock,
    enemies,
  ) {
    const rain = weatherMods.particleKind === "rain";
    weatherRenderer.updateAndDraw(
      ctx,
      canvas.width,
      canvas.height,
      rain && phase !== "play"
        ? 0
        : frameDt * (reducedMotion && weatherMods.folkloreSprite ? 0.3 : 1),
      weatherMods,
      reducedMotion,
      rain && survival ? links.landRain : undefined,
      survivalViews.screenShelter(camera),
      survival,
    );
    if (survival) {
      drawMythWeather(ctx, weatherMods, survival.age, reducedMotion);
      survivalViews.drawWarmText(ctx, camera);
    }
    if (mode === "survival" && phase === "play") {
      drawProjectileEdgeCues({
        ctx,
        canvas,
        enemies,
        enemyProjectiles: deps.enemyProjectiles,
        camera,
        clearPath: deps.clearCombatPath,
      });
    }
    if (mode === "survival" && survival) links.drawTileCursor();
    else if (phase === "play") {
      const nearby = target();
      if (nearby) {
        const at = point(nearby.x, nearby.y);
        const x = clamp(at.x - camera.x, 19, 365);
        const y = clamp(at.y - camera.y - 22, 7, 199);
        links.rect("#111b26", x - 7, y, 14, 12);
        ctx.strokeStyle = "#d9b878";
        ctx.strokeRect(x - 6.5, y + 0.5, 13, 11);
        ctx.font = "bold 8px monospace";
        ctx.fillStyle = "#ffe8a9";
        ctx.textAlign = "center";
        ctx.fillText("E", x, y + 9);
        if (
          ["blessing", "treasure", "board", "landmark"].includes(nearby.type)
        ) {
          const labelX = clamp(x, 34, 350);
          ctx.font = "8px Microsoft YaHei, sans-serif";
          const width = Math.ceil(ctx.measureText(nearby.name).width) + 6;
          links.rect("#111b26", labelX - width / 2, y - 12, width, 11);
          ctx.fillStyle = nearby.color ?? "#f6d6a1";
          ctx.fillText(nearby.name, labelX, y - 4);
        }
      }
    }
    if (flash > 0) {
      const borderAlpha = Math.min(reducedMotion ? 0.42 : 0.84, flash * 3);
      ctx.strokeStyle = `rgba(252,99,108,${borderAlpha})`;
      ctx.lineWidth = 3;
      ctx.strokeRect(1, 1, 382, 222);
      ctx.lineWidth = 1;
    }
    if (clock >= 0.12) {
      drawMini();
      resetMiniClock();
    }
  }
  return { drawScreenEffects };
}
