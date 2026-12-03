import { clamp, point } from "./config.js";
import { drawMythWeather } from "./mythPixels.js";
import { drawProjectileEdgeCues } from "./projectileEdgeCue.js";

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
    if (survival)
      drawMythWeather(ctx, weatherMods, survival.age, reducedMotion);
    if (survival) survivalViews.drawWarmText(ctx, camera);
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
