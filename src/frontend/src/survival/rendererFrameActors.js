import { drawBurnStatus } from "./burnStatusArt.js";
import { itemArt } from "./itemSprites.js";

export function createRendererFrameActors(deps, links) {
  const { survivalViews, drawParticles, drawArrows, addGearActors } = deps;
  function drawFrameActors(drops, enemies, mode, survival, player, tick) {
    for (const drop of drops) {
      if (!drop.taken) {
        const y = drop.y - 6 + (Math.floor(tick * 5) % 2);
        links.sprite(itemArt.heal, drop.x - 4, y);
      }
    }
    const actors = enemies.map((e) => ({
      y: e.y,
      draw: () => {
        const hit = Math.min(1, (e.hurtTimer ?? e.stun ?? 0) * 3.5);
        links.squashed(e.x, e.y + 4, 1 + 0.1 * hit, 1 - 0.1 * hit, () =>
          links.drawEnemy(e),
        );
        if (survival) drawBurnStatus(links.rect, e, survival.age);
      },
    }));
    if (mode === "survival" && survival) links.addSurvivalActors(actors);
    else addGearActors(actors);
    actors.push({
      y: player.y,
      draw: () =>
        links.squashed(
          player.x,
          player.y + 3,
          player.sqx ?? 1,
          player.sqy ?? 1,
          links.hero,
        ),
    });
    for (const actor of actors.sort((a, b) => a.y - b.y)) actor.draw();
    if (survival) {
      survivalViews.drawPickups((id, x, y) => links.sprite(itemArt[id], x, y));
    }
    drawArrows();
    links.drawEnemyThreats();
    drawParticles();
  }

  return { drawFrameActors };
}
