import { entryImports } from "./survivalEntryImports.js";

const { chillSpeed, isPlantSolidAt, solidTerrain, MAX_HP, SIZE, point } =
  entryImports;

export function createSurvivalEntryMovement(run) {
  function healingDrop(at) {
    return { x: at.x, y: at.y, contentId: run.healingPickupId, taken: false };
  }

  function newRun() {
    run.player = {
      ...point(run.camp.x, run.camp.y),
      contentId: run.contentId("creature", "hero"),
      hp: MAX_HP,
      dx: 1,
      dy: 0,
      cooldown: 0,
      hurt: 0,
      moving: false,
      walk: 0,
      action: null,
    };
    run.resetCraftJob();
    run.clearPointer();
    run.resetNextWork();
    run.clearPickupNotices();
    run.clearNightThreats();
    run.drops = [];
    run.emberBrazierTime = 0;
    run.lit = new Set();
    run.clearParticles();
    run.resetCamera();
    run.clearFoliage();
    run.clock = 0;
    run.elapsed = 0;
    run.defeated = 0;
    run.flash = 0;
    run.dayTime = 0;
    run.hitStop = 0;
    run.trauma = 0;
    run.impulseX = 0;
    run.impulseY = 0;
    run.attackBuffer = 0;
    run.interactionBuffered = false;
    run.footTravel = 0;
    run.impactRings = [];
    run.fireClock = 0;
    run.updateTime();
    run.renderHud();
  }

  function start() {
    run.$("survivalStart").hidden = true;
    newRun();
    run.resumeFromOverlay();
  }

  function tileAt(x, y) {
    return run.terrainTile(Math.floor(x / SIZE), Math.floor(y / SIZE));
  }

  function clearAt(x, y, r = 4) {
    for (const [ox, oy] of [
      [-r, -r],
      [-r, r],
      [r, -r],
      [r, r],
    ]) {
      const px = x + ox;
      const py = y + oy;
      const tile = tileAt(px, py);
      if (
        solidTerrain(tile) ||
        (run.mode === "adventure" &&
          run.lit.size < 3 &&
          Math.floor(px / SIZE) === 35 &&
          [15, 16, 17].includes(Math.floor(py / SIZE))) ||
        (run.mode === "survival" &&
          (run.buildingBlocks(Math.floor(px / SIZE), Math.floor(py / SIZE)) ||
            isPlantSolidAt(
              run.plantRegistry,
              Math.floor(px / SIZE),
              Math.floor(py / SIZE),
            )))
      ) {
        return false;
      }
    }
    return true;
  }

  function move(entity, dx, dy, r) {
    let stepX = dx;
    let stepY = dy;
    if (entity.thermal && run.survival) {
      const mult = chillSpeed(entity, run.survival.age);
      stepX *= mult;
      stepY *= mult;
    }
    if (clearAt(entity.x + stepX, entity.y, r)) entity.x += stepX;
    if (clearAt(entity.x, entity.y + stepY, r)) entity.y += stepY;
  }
  return { healingDrop, newRun, start, tileAt, clearAt, move };
}
