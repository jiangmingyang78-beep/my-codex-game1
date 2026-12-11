import { makeSnowWeaselOutline } from "../entities/snowWeaselOutline";
import { survivalAnimalFrame } from "../game/textures/survivalAnimalArt.ts";
import { mythTreeFrame } from "../render/textures/mythSpriteBakery";
import { despawnAlpha } from "../systems/combat/spawnRules.ts";
import { animalArt, animalFeedTime, enemyArt } from "./characterSprites.js";
import { SIZE, clamp } from "./config.js";
import { survivalEnemyInkPolarity } from "./inkCombat.js";
import { itemArt } from "./itemSprites.js";
import { mythFrameIndex } from "./mythPixels.js";

export function createRendererEnemies(deps, links) {
  const {
    ctx,
    enemyProjectiles,
    enemyAoeZones,
    tuning,
    getState,
    shieldRaised,
  } = deps;
  function drawSeedTelegraph(e) {
    const { attack } = e._def;
    ctx.save();
    ctx.lineWidth = 1;
    ctx.strokeStyle = "#ff985f";
    ctx.fillStyle = "rgba(246,120,90,.20)";
    ctx.beginPath();
    if (e.seedType === "lunge") {
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(
        e.x + e.dirX * attack.distanceTiles * SIZE,
        e.y + e.dirY * attack.distanceTiles * SIZE,
      );
    } else if (e.seedType === "stalk_melee") {
      const { x, y } = e;
      const reach = attack.reachTiles * SIZE;
      ctx.ellipse(x, y, reach, reach * 0.7, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.aimX !== undefined && e.aimY !== undefined) {
      if (attack.mode === "projectile") {
        ctx.moveTo(e.x, e.y);
        ctx.lineTo(e.aimX, e.aimY);
        ctx.moveTo(e.aimX + 5, e.aimY);
        ctx.arc(e.aimX, e.aimY, 5, 0, Math.PI * 2);
      } else {
        const radius = (attack.radiusTiles ?? 1.2) * SIZE;
        ctx.arc(e.aimX, e.aimY, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  function drawEnemyThreats() {
    ctx.save();
    for (const zone of enemyAoeZones) {
      if (!links.inView(zone.x, zone.y, zone.radius + 2)) continue;
      ctx.globalAlpha = clamp(zone.remaining / 0.28, 0, 1);
      ctx.strokeStyle = "#ffe0a4";
      ctx.fillStyle = "rgba(248,122,91,.36)";
      ctx.beginPath();
      ctx.arc(zone.x, zone.y, zone.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const shot of enemyProjectiles) {
      if (!links.inView(shot.x, shot.y, 8)) continue;
      const ink = shot.inkPolarity === "black";
      const color = ink
        ? "#352639"
        : shot.inkPolarity === "white"
          ? "#fffdf4"
          : "#bba4ec";
      links.rect(color, shot.x - 2, shot.y - 6, 5, 4);
      links.rect(ink ? "#e94435" : "#fff4d3", shot.x - 1, shot.y - 5, 3, 2);
    }
    ctx.restore();
  }

  const edges = new WeakMap();
  function drawEnemy(e) {
    const run = getState();
    const { player, lit, tick } = run;
    if (
      e.hp <= 0 ||
      !links.inView(e.x, e.y) ||
      (e.id === "keeper" && lit.size < 3)
    ) {
      return;
    }
    if (e._def) {
      const alpha = despawnAlpha(e, player, tuning.despawnRadius * SIZE, SIZE);
      ctx.save();
      ctx.globalAlpha *= alpha;
    }
    const { x, y } = e;
    const boss = e.id === "keeper";
    const bat = e.id === "bat";
    const shield = e.id === "shield";
    const elite = e.max > 2;
    const bob = Math.floor(tick * 7 + e.index) % 2;
    links.shadow(x, y, boss ? 21 : 14);
    if (e._def && e.phase === "windup") drawSeedTelegraph(e);
    if (e.wind > 0) {
      for (let i = 0; i < 8; i++) {
        links.rect(
          "#f7ae72",
          x + Math.cos(i * 0.785) * 13,
          y + Math.sin(i * 0.785) * 9,
          2,
          1,
        );
      }
    }
    const art =
      enemyArt[e.enemyId] ??
      enemyArt[bat ? (bob ? "batUp" : "batDown") : shield ? "stone" : e.id];
    const hurt = (e.hurtTimer ?? e.stun) > 0;
    const sprite = hurt ? art.hit : art.normal;
    const py = y - (bat ? 3 : 0) - bob;
    const mirror = e._def ? e.dirX < 0 : !boss && !bat && player.x < x;
    const polarity = survivalEnemyInkPolarity(run, e);
    if (polarity) {
      let variants = edges.get(sprite);
      if (!variants) {
        variants = {};
        edges.set(sprite, variants);
      }
      const paper = polarity === "white";
      variants[polarity] ??= {
        image: makeSnowWeaselOutline(
          sprite.image,
          paper ? [249, 244, 226, 255] : [39, 30, 45, 255],
          !paper,
        ),
        anchorX: sprite.anchorX + 1,
        anchorY: sprite.anchorY + 1,
      };
      links.sprite(variants[polarity], x, py, mirror);
    }
    links.sprite(sprite, x, py, mirror);
    if (polarity === "black")
      links.rect(
        "#f44737",
        x + (mirror ? -3 : 2),
        py - sprite.anchorY / 2,
        2,
        1,
      );
    if (shield) {
      const angle = e.shieldAngle ?? Math.PI;
      const raised = shieldRaised(e);
      const sx = x + Math.cos(angle) * (raised ? 8 : 10);
      const sy = y + Math.sin(angle) * 5 - (raised ? 9 : 5);
      links.rect("#272a36", sx - 3, sy - 2, 8, 11);
      links.rect("#775e50", sx - 2, sy - 1, 6, 9);
      links.rect(raised ? "#ddd5b3" : "#929184", sx - 1, sy, 4, 6);
      links.rect("#8b786c", sx + 1, sy + 1, 2, 6);
      if (!raised) links.rect("#f2a477", x - 2, y - 16, 4, 2);
    }
    if (elite || e.hp < e.max) {
      const w = boss ? 26 : 15;
      const barX = x - w / 2;
      const barY = y - (boss ? 25 : 20);
      links.rect("#211923", barX, barY, w, 3);
      links.rect("#ed927a", barX, barY, Math.round((w * e.hp) / e.max), 2);
    }
    if (e._def) ctx.restore();
  }

  return { drawSeedTelegraph, drawEnemyThreats, drawEnemy };
}

export function createRendererWildlife(deps, links) {
  const {
    ctx,
    cultivatedPlantArt,
    cultivatedPlantStages,
    wildAnimalArt,
    wildSpeciesById,
    getState,
    castShadow,
  } = deps;
  function drawAnimal(a) {
    const { survival, henId, tick } = getState();
    const { x, y } = a;
    if (!links.inView(x, y)) return;
    links.shadow(x, y, 10);
    const hen = a.kind === henId;
    const kind = hen ? "hen" : "sheep";
    const frame = survivalAnimalFrame(kind, animalFeedTime[kind] - a.feed);
    const glance =
      hen && frame === 0 && Math.floor((survival.age + a.home.x) / 3) % 2 === 1;
    links.sprite(animalArt[kind][frame], x, y, glance);
    if (a.ready) {
      links.sprite(
        itemArt[hen ? "egg" : "wool"],
        x - 6,
        y - 22 - (Math.floor(tick * 4) % 2),
      );
    }
  }

  function drawWildAnimal(animal) {
    const { survival, tick } = getState();
    const { x, y } = animal;
    if (!links.inView(x, y)) return;
    const species = wildSpeciesById.get(animal.kind);
    const lift = species.hover ? 4 + Math.sin(survival.age * 8) * 2 : 0;
    links.shadow(x, y, 8);
    links.sprite(
      wildAnimalArt[animal.kind],
      x,
      y - lift,
      Math.sin(survival.age * 0.8 + animal.cycle) < 0,
    );
    if (survival.wildFeed[animal.id] <= survival.age) {
      links.sprite(
        itemArt[species.yield],
        x - 6,
        y - 19 - lift - (Math.floor(tick * 4) % 2),
      );
    }
  }

  function drawCultivatedPlant(plant, x, y) {
    const { tick, reducedMotion, dailyClock, dayTime } = getState();
    const myth =
      !plant.stump &&
      mythTreeFrame(
        plant.plantId,
        dayTime >= dailyClock.nightStart,
        mythFrameIndex(tick, reducedMotion),
      );
    const early =
      !plant.stump && cultivatedPlantStages.get(plant.plantId)?.[plant.stage];
    const scale =
      early || plant.stump || plant.stage === 2
        ? 1
        : plant.stage === 1
          ? 0.72
          : 0.6;
    const art =
      myth ||
      early ||
      cultivatedPlantArt[
        plant.stump ? "stump" : plant.stage === 0 ? "sapling" : plant.plantId
      ];
    const sway =
      !reducedMotion && plant.hitShakeSec > 0
        ? Math.round(Math.sin(tick * 72) * plant.hitShakeSec * 10)
        : 0;
    castShadow(x, y + 3, plant.stage === 2 && !plant.stump ? 13 : 8, 2, 0.38);
    const drawX = x + sway;
    if (scale === 1) links.sprite(art, drawX, y);
    else {
      ctx.drawImage(
        art.image,
        drawX - art.anchorX * scale,
        y - art.anchorY * scale,
        art.image.width * scale,
        art.image.height * scale,
      );
    }
  }

  return { drawAnimal, drawWildAnimal, drawCultivatedPlant };
}
