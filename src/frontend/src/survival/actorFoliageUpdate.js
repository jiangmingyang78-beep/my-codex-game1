export function createActorFoliageUpdate({ getState, mode, foliageAround }) {
  function push(actor, player, dt, radius) {
    if (
      actor !== player &&
      (Math.abs(actor.x - player.x) > 230 || Math.abs(actor.y - player.y) > 150)
    )
      return;
    const speed =
      actor._px === undefined ||
      (actor.x === actor._px && actor.y === actor._py)
        ? 0
        : Math.hypot(actor.x - actor._px, actor.y - actor._py) / dt;
    actor._px = actor.x;
    actor._py = actor.y;
    if (speed > 4) foliageAround(actor.x, actor.y, speed, dt, radius);
  }

  return (dt) => {
    const { player, enemies, wildlife } = getState();
    if (!player) return;
    push(player, player, dt);
    if (enemies) for (const enemy of enemies) push(enemy, player, dt, 13);
    if (mode === "survival" && wildlife)
      for (const animal of wildlife) push(animal, player, dt, 11);
  };
}
