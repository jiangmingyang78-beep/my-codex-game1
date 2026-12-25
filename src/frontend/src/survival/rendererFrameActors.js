import { drawBurnStatus } from "./burnStatusArt.js";
import { itemArt } from "./itemSprites.js";

const byActorY = (a, b) => a.y - b.y;

export function createRendererFrameActors(deps, links) {
  const { survivalViews, drawParticles, drawArrows, addGearActors } = deps;
  const actors = [];
  const enemyActors = new WeakMap();
  const drawPickup = (id, x, y) => links.sprite(itemArt[id], x, y);
  let player;
  let survival;
  const playerActor = {
    y: 0,
    draw: () => {
      links.squashed(
        player.x,
        player.y + 3,
        player.sqx ?? 1,
        player.sqy ?? 1,
        links.hero,
      );
      if (survival) links.drawGrassFront?.(player);
      if (survival) links.drawCanopy?.(player);
    },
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
          if (survival) links.drawGrassFront?.(enemy);
          if (survival) links.drawCanopy?.(enemy);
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
    if (actors.length > 1) actors.sort(byActorY);
    for (const actor of actors) actor.draw();
    if (survival) survivalViews.drawPickups(drawPickup);
    drawArrows();
    links.drawEnemyThreats();
    drawParticles();
  }

  return { drawFrameActors };
}
