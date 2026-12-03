import { bundleMilestones } from "../core/bundleMilestoneSystem.ts";
import { temperatureComfort } from "../core/survivalCouplingSystem.ts";
import { hasXirang } from "../systems/myth/ritualFacilities.ts";
import { FIRST_FRONTIER_BIOME } from "../systems/survival/survivalBiomes.ts";
import { sacredTerrainSpeed } from "./mythTreeRuntime.js";
import { entryImports } from "./survivalEntryImports.js";

const { winterMovementMultiplier, supportsSnowFootprint, SIZE, distance, PT } =
  entryImports;

const KEYBOARD_DIAGONAL_LENGTH = Math.hypot(1, 1);

export function createSurvivalEntryPlayer(run) {
  function update(dt) {
    run.elapsed += dt;
    run.player.hurt = Math.max(0, run.player.hurt - dt);
    run.player.cooldown = Math.max(0, run.player.cooldown - dt);
    if (run.player.action) {
      run.player.action.elapsed += dt;
      if (run.player.action.elapsed >= run.player.action.duration)
        run.player.action = null;
    }
    run.attackBuffer = Math.max(0, run.attackBuffer - dt);
    const crafting = Boolean(run.getCraftJob());
    if (crafting) run.advanceCraft(dt);
    let x =
      Number(run.keys.has("d") || run.keys.has("arrowright")) -
      Number(run.keys.has("a") || run.keys.has("arrowleft"));
    let y =
      Number(run.keys.has("s") || run.keys.has("arrowdown")) -
      Number(run.keys.has("w") || run.keys.has("arrowup"));
    run.player.moving = false;
    run.player.campSpeed = 0;
    if (!crafting && (x !== 0 || y !== 0)) {
      if (x !== 0 && y !== 0) {
        x /= KEYBOARD_DIAGONAL_LENGTH;
        y /= KEYBOARD_DIAGONAL_LENGTH;
      }
      run.player.dx = x;
      run.player.dy = y;
      const previousX = run.player.x;
      const previousY = run.player.y;
      const baseSpeed =
        run.loadout()?.stats?.move ??
        (run.survival?.stock.trailBoots > 0 ? 91 * 1.12 : 91);
      const surface = run.seededWorld?.getTileMeta(
        Math.floor(run.player.x / SIZE),
        Math.floor(run.player.y / SIZE),
      );
      const flooded =
        surface?.biomeId === FIRST_FRONTIER_BIOME &&
        surface.material === "mud" &&
        run.weatherMods.autoWater;
      const stabilized =
        surface?.material === "mud" &&
        hasXirang(
          run.survival?.myth,
          Math.floor(previousX / SIZE),
          Math.floor(previousY / SIZE),
        );
      const walk =
        (stabilized
          ? (surface.walkSpeedMultiplier ?? 1) / 0.88
          : (surface?.walkSpeedMultiplier ?? 1)) *
        (flooded && !stabilized ? 0.8 : 1);
      const speed =
        baseSpeed *
        run.weatherMods.moveSpeedMult *
        (run.elementGrid?.size
          ? run.elementGrid.speed(
              Math.floor(run.player.x / SIZE),
              Math.floor(run.player.y / SIZE),
              walk,
              surface?.snowDepth ?? 0,
            )
          : walk);
      const thermalComfort = temperatureComfort(
        run.survival?.survivalCondition,
      );
      const cozyComfort = run.survival
        ? winterMovementMultiplier(
            run.survival,
            run.survival.cozyMode,
            run.keys.has("shift"),
          )
        : 1;
      const comfort =
        thermalComfort < 1
          ? Math.min(thermalComfort, cozyComfort)
          : cozyComfort;
      const travelSpeed =
        speed *
        comfort *
        sacredTerrainSpeed(
          run,
          Math.floor(previousX / SIZE),
          Math.floor(previousY / SIZE),
        ) *
        bundleMilestones.perks(run.survival?.bundleProgress).move;
      run.move(run.player, x * travelSpeed * dt, y * travelSpeed * dt, 4);
      const travel = Math.hypot(
        run.player.x - previousX,
        run.player.y - previousY,
      );
      run.player.campSpeed = dt > 0 ? travel / dt : 0;
      run.player.moving = travel > 0.001;
      run.player.walk = (run.player.walk + travel) % 40;
      run.footTravel += travel;
      if (run.footTravel >= 20) {
        run.footTravel -= 20;
        const type = run.tileAt(run.player.x, run.player.y);
        const tx = Math.floor(run.player.x / SIZE);
        const ty = Math.floor(run.player.y / SIZE);
        const contact = run.seededWorld?.getTileMeta(tx, ty);
        const stone = type === 3 || type === 7 || contact?.material === "stone";
        const snow = Boolean(
          contact &&
            supportsSnowFootprint(contact) &&
            (run.elementGrid?.at(tx, ty)?.meltedSnow ?? 0) <= 0.8,
        );
        const side = run.player.walk < 20 ? 2 : -2;
        if (type === 4) run.sound("frost");
        else if (snow) run.sound(side > 0 ? "wetSnowLeft" : "wetSnowRight");
        else if (stone) run.sound("stepStone");
        else run.sound("grass");
        if (snow) {
          run.snowTracks.push({
            x: run.player.x - y * side,
            y: run.player.y + x * side + 3,
            born: run.tick,
          });
          if (run.snowTracks.length > 24) run.snowTracks.shift();
        } else if (type === 4) {
          run.spawn(
            PT.ripple,
            run.player.x,
            run.player.y + 3,
            0,
            0,
            0,
            0,
            0.75,
            "#d8f6f8",
            "#4f8ea6",
            1,
            9,
            0,
            0,
          );
          run.spawn(
            PT.ripple,
            run.player.x,
            run.player.y + 3,
            0,
            0,
            0,
            0,
            0.55,
            "#bfe9ee",
            "#4f8ea6",
            1,
            5,
            0,
            0,
          );
          run.sparks(
            run.player.x,
            run.player.y + 2,
            "#9ce8ff",
            2,
            "water",
            -x,
            -y,
          );
        } else {
          run.sparks(
            run.player.x,
            run.player.y + 2,
            stone ? "#958372" : "#91a47a",
            3,
            "dust",
            -x,
            -y,
          );
        }
      }
    }
    if (run.interactionBuffered) {
      run.interactionBuffered = false;
      const pendingTool = run.consumePointerTool();
      if (!crafting) {
        if (run.mode === "survival" && pendingTool) {
          run.tapTerrain(run.interactCell(), pendingTool);
        } else {
          run.interact();
        }
      } else {
        run.clearPointerCell();
      }
      if (run.phase !== "play") return;
    }
    if (!crafting && !run.hitStop) {
      if (run.getPointerPress()) run.holdPointer();
      if (!run.hitStop) {
        if (run.keys.has(" ") || run.attackBuffer > 0) run.attack();
        else run.automaticAttack();
      }
    }
    if (run.survival) run.seedNearbyPlants();
    if (!run.hitStop) run.advanceArrows(dt);
    if (run.survival && !run.hitStop && run.enemies.length) {
      run.syncSurvivalLight();
      run.navigation.prepare(run.player, run.obstacleVersion);
      run.navigation.clearCrowd();
      for (const enemy of run.enemies)
        if (enemy.hp > 0) run.navigation.addActor(enemy);
    }
    if (!run.hitStop) {
      for (const enemy of run.enemies) {
        run.enemyUpdate(enemy, dt);
        if (run.phase !== "play" || run.hitStop > 0) return;
      }
    }
    run.updateEnemyThreats(dt);
    if (run.phase !== "play") return;
    for (const drop of run.drops) {
      if (
        !drop.taken &&
        run.player.hp < run.maxHealth() &&
        distance(run.player, drop) < 10
      ) {
        drop.taken = true;
        run.player.hp = Math.min(run.maxHealth(), run.player.hp + 1);
        run.renderHud();
        run.sound("heal");
        run.sparks(drop.x, drop.y, "#ffa3a8", 7);
      }
    }
    if (run.mode === "survival") run.updateSurvival(dt);
    const zone = run.zoneAt();
    if (run.$("zone").textContent !== zone) run.$("zone").textContent = zone;
  }
  return { update };
}
