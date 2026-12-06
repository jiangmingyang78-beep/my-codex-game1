import { itemArt } from "./itemSprites.js";

const burnFlame = [
  "...d.",
  "..dhd",
  ".dhhd",
  "dhmhd",
  "dhmhd",
  ".dhd.",
  "..d..",
];
const burnColors = { d: "#342331", h: "#f68d50", m: "#ffe0a0" };
function drawBurnStatus(rect, enemy, age) {
  if (enemy.hp <= 0 || (enemy.thermal?.burnUntil ?? 0) <= age) return;
  const left = Math.round(enemy.x) - 2;
  const top = Math.round(enemy.y) - 24;
  for (let y = 0; y < burnFlame.length; y++)
    for (let x = 0; x < burnFlame[y].length; x++) {
      const color = burnColors[burnFlame[y][x]];
      if (color) rect(color, left + x, top + y, 1, 1);
    }
}

const byActorY = (a, b) => a.y - b.y;

export function createRendererFrameActors(deps, links) {
  const { survivalViews, drawParticles, drawArrows, addGearActors } = deps;
  const actors = [];
  const enemyActors = new WeakMap();
  let player;
  let survival;
  const playerActor = {
    y: 0,
    draw: () =>
      links.squashed(
        player.x,
        player.y + 3,
        player.sqx ?? 1,
        player.sqy ?? 1,
        links.hero,
      ),
  };

  function enemyActor(enemy) {
    let actor = enemyActors.get(enemy);
    if (!actor) {
      const drawEnemy = () => links.drawEnemy(enemy);
      actor = {
        y: 0,
        draw: () => {
          const hit = Math.min(1, (enemy.hurtTimer ?? enemy.stun ?? 0) * 3.5);
          links.squashed(
            enemy.x,
            enemy.y + 4,
            1 + 0.1 * hit,
            1 - 0.1 * hit,
            drawEnemy,
          );
          if (survival) drawBurnStatus(links.rect, enemy, survival.age);
        },
      };
      enemyActors.set(enemy, actor);
    }
    actor.y = enemy.y;
    return actor;
  }

  function drawFrameActors(
    drops,
    enemies,
    mode,
    frameSurvival,
    framePlayer,
    tick,
  ) {
    player = framePlayer;
    survival = frameSurvival;
    for (const drop of drops) {
      if (!drop.taken) {
        const y = drop.y - 6 + (Math.floor(tick * 5) % 2);
        links.sprite(itemArt.heal, drop.x - 4, y);
      }
    }
    actors.length = 0;
    for (const enemy of enemies) actors.push(enemyActor(enemy));
    if (mode === "survival" && survival) links.addSurvivalActors(actors);
    else addGearActors(actors);
    playerActor.y = player.y;
    actors.push(playerActor);
    for (const actor of actors.sort(byActorY)) actor.draw();
    if (survival) {
      survivalViews.drawPickups((id, x, y) => links.sprite(itemArt[id], x, y));
    }
    drawArrows();
    links.drawEnemyThreats();
    drawParticles();
  }

  return { drawFrameActors };
}
