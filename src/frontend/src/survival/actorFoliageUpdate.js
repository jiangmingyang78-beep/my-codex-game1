export function createActorFoliageUpdate({ getState, mode, foliageAround }) {
  const livestock = new WeakMap();
  function push(
    actor,
    player,
    dt,
    radius,
    previous = actor,
    pressureOnly = false,
  ) {
    if (
      actor !== player &&
      (Math.abs(actor.x - player.x) > 230 || Math.abs(actor.y - player.y) > 150)
    )
      return;
    const speed =
      previous._px === undefined ||
      (actor.x === previous._px && actor.y === previous._py)
        ? 0
        : Math.hypot(actor.x - previous._px, actor.y - previous._py) / dt;
    previous._px = actor.x;
    previous._py = actor.y;
    if (speed > 4) {
      if (pressureOnly) foliageAround(actor.x, actor.y, speed, dt, radius, true);
      else foliageAround(actor.x, actor.y, speed, dt, radius);
    }
  }

  return (dt) => {
    const { player, enemies, wildlife, survival } = getState();
    if (!player) return;
    push(player, player, dt);
    if (enemies) for (const enemy of enemies) push(enemy, player, dt, 13);
    if (mode === "survival" && wildlife)
      for (const animal of wildlife) push(animal, player, dt, 11);
    if (mode === "survival" && survival?.animals) {
      for (const animal of survival.animals) {
        // Livestock are serialized. Keep render history outside the save.
        if (!livestock.has(animal)) livestock.set(animal, {});
        push(animal, player, dt, 11, livestock.get(animal), true);
      }
    }
  };
}
