import { despawnAlpha } from "../systems/combat/spawnRules.ts";
import { enemyArt } from "./characterSprites.js";
import { SIZE, clamp } from "./config.js";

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
      links.rect("#bba4ec", shot.x - 2, shot.y - 6, 5, 4);
      links.rect("#fff4d3", shot.x - 1, shot.y - 5, 3, 2);
    }
    ctx.restore();
  }

  function drawEnemy(e) {
    const { player, lit, tick } = getState();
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
    links.sprite(
      hurt ? art.hit : art.normal,
      x,
      y - (bat ? 3 : 0) - bob,
      e._def ? e.dirX < 0 : !boss && !bat && player.x < x,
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
