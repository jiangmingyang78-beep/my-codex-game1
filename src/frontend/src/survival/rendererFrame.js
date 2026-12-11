import balance from "../data/survival_balance.json";
import { INK_GESTURE, INK_LIMITS } from "../features/ink/sim/inkAbilityConfig";
import {
  INK_GESTURE_FX_SEC,
  drawCanvasInkGesture,
} from "../features/ink/view/fx/inkBrushSweep";
import { drawChemistry } from "../game/world/chemistryArt";
import {
  beginWorld,
  currentPass,
} from "../render/lighting/SurvivalLightingBridge";
import { WORLD_MAX, WORLD_MIN } from "../systems/survival/survivalBiomes.ts";
import { HEIGHT, SIZE, WIDTH, clamp, tileColors } from "./config.js";
import { survivalInkState } from "./inkCombat.js";
import { drawMythScenery } from "./mythPixels.js";
import { makeCanvas } from "./terrainSprites.js";

const lowGround = (world, x, y) => {
  const tile = world.getTileMeta(x, y);
  return tile.biomeId === 2 && tile.material === "mud";
};

function createBasinFogArt(ctx, terrainTile, biomeAt) {
  let world;
  let lastX;
  let lastY;
  let strip;
  let texture;
  function locate(x, y) {
    for (let dy = -3; dy <= 3; dy++)
      for (let dx = -3; dx <= 3; dx++) {
        const tx = x + dx;
        const ty = y + dy;
        if (lowGround(world, tx, ty) && terrainTile(tx, ty + 1) === 5) {
          const cells = [];
          for (let offset = -2; offset <= 2; offset++) {
            const nx = tx + offset;
            const ny = [ty, ty - 1, ty + 1].find((row) =>
              lowGround(world, nx, row),
            );
            if (ny !== undefined) cells.push([nx, ny, offset]);
          }
          if (cells.length >= 3) return cells;
        }
      }
  }
  return function drawBasinFog({ seededWorld, player, camera }) {
    if (world !== seededWorld) {
      world = seededWorld;
      strip = lastX = lastY = undefined;
    }
    if (!world) return;
    if (!strip) {
      const x = Math.floor(player.x / SIZE);
      const y = Math.floor(player.y / SIZE);
      if (x === lastX && y === lastY) return;
      lastX = x;
      lastY = y;
      if (biomeAt(x, y)?.floor !== 4) return;
      strip = locate(x, y);
    }
    if (!strip) return;
    const [x, y] = strip[0];
    if (
      x * SIZE > camera.x + 390 ||
      (x + 5) * SIZE < camera.x ||
      y * SIZE > camera.y + 270 ||
      (y + 4) * SIZE < camera.y
    )
      return;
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

export function createRendererFrame(deps, actionState, links) {
  const {
    ctx,
    getState,
    unloadDistantChunks,
    applyLighting,
    postProcess,
    drawParticles,
    getTerrainHelpers,
  } = deps;
  const basinFog = createBasinFogArt(ctx, deps.terrainTile, deps.biomeAt);
  function draw() {
    const state = getState();
    const {
      mode,
      phase,
      survival,
      player,
      enemies,
      drops,
      camera,
      tick,
      clock,
      flash,
      frameDt,
      trauma,
      impulseX,
      impulseY,
      shakeEnabled,
      reducedMotion,
      snowTracks,
      weatherMods,
      elementMarks,
    } = state;
    const { flame } = getTerrainHelpers();
    unloadDistantChunks();
    const canShake = shakeEnabled && !reducedMotion;
    const shaking = canShake ? trauma * trauma : 0;
    const min = mode === "survival" ? WORLD_MIN * SIZE : 0;
    const right = (mode === "survival" ? WORLD_MAX : WIDTH) * SIZE;
    const bottom = (mode === "survival" ? WORLD_MAX : HEIGHT) * SIZE;
    const camTX = clamp(player.x - 192, min, right - 384);
    const camTY = clamp(player.y - 112, min, bottom - 224);
    if (
      actionState.camSX === null ||
      Math.abs(camTX - actionState.camSX) > 110 ||
      Math.abs(camTY - actionState.camSY) > 110
    ) {
      actionState.camSX = camTX;
      actionState.camSY = camTY;
    } else {
      const follow = 1 - Math.exp(-frameDt * 10);
      actionState.camSX += (camTX - actionState.camSX) * follow;
      actionState.camSY += (camTY - actionState.camSY) * follow;
    }
    camera.x = Math.round(
      actionState.camSX +
        (canShake ? impulseX : 0) +
        Math.sin(tick * 61) * 6.5 * shaking,
    );
    camera.y = Math.round(
      actionState.camSY +
        (canShake ? impulseY : 0) +
        Math.sin(tick * 47 + 1.2) * 5 * shaking,
    );
    links.rect(tileColors[0], 0, 0, 384, 224);
    if (survival) beginWorld(ctx);
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    links.tiles();
    links.drawWorldScenery(
      survival,
      mode,
      phase,
      tick,
      reducedMotion,
      frameDt,
      snowTracks,
      elementMarks,
      flame,
    );
    if (survival && deps.basinFogEnabled !== false) basinFog(state);
    if (survival) drawMythScenery(ctx, state, links.inView);
    if (mode === "survival" && state.elementGrid)
      drawChemistry(
        state.elementGrid,
        { x: camera.x, y: camera.y, width: 384, height: 224 },
        links.rect,
      );
    if (survival?.inkScars) {
      const x0 = Math.floor(camera.x / SIZE);
      const y0 = Math.floor(camera.y / SIZE);
      for (let y = y0; y <= y0 + 14; y++)
        for (let x = x0; x <= x0 + 24; x++)
          if (survival.inkScars[`${x},${y}`]) {
            links.rect("#53424b", x * SIZE, y * SIZE + 7, SIZE, 2);
            links.rect("#d7c7aa", x * SIZE + 3, y * SIZE + 7, 6, 1);
          }
    }
    links.drawFrameActors(drops, enemies, mode, survival, player, tick);
    ctx.restore();
    applyLighting();
    deps.drawCoverage?.();
    ctx.save();
    ctx.translate(-camera.x, -camera.y);
    const mark = state.inkGestureMark;
    if (mark && clock - mark.begin < INK_GESTURE_FX_SEC)
      drawCanvasInkGesture(
        ctx,
        mark.gesture,
        reducedMotion ? 0.27 : (clock - mark.begin) / INK_GESTURE_FX_SEC,
      );
    if (survival) {
      const ink = survivalInkState(state);
      for (const anchor of [ink?.seal, ink?.stamp]) {
        if (!anchor) continue;
        const radius =
          (anchor === ink.stamp
            ? INK_GESTURE.sealRadiusTiles
            : INK_LIMITS.sealRadiusTiles +
              (ink.boost ? INK_GESTURE.sealBonusTiles : 0)) * SIZE;
        ctx.strokeStyle = "#c74b40a8";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(
          (anchor.tx + 0.5) * SIZE,
          (anchor.ty + 0.5) * SIZE,
          radius,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
      }
    }
    links.drawImpactRings();
    drawParticles(true);
    ctx.restore();
    postProcess();
    const condition = survival?.survivalCondition;
    if (condition && mode === "survival")
      currentPass(ctx)?.post(
        tick,
        Math.max(0, 1 - condition.temperature / balance.limits.coldStress),
        condition.sanity,
        reducedMotion,
      );
    links.drawScreenEffects(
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
    );
  }

  return { draw };
}
