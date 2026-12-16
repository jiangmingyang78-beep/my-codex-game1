export function createFrameLoop({
  ctx,
  cam,
  system,
  state,
  isGalaxy,
  stepCamera,
  updateSystem,
  background,
  drawScene,
  createGalaxyView,
  clock,
  requestFrame,
  cancelFrame,
  now,
  onHits,
}) {
  let last = null;
  let galaxyRenderer = null;
  let pending = null;

  function frame(timestamp) {
    if (last === null) last = timestamp;
    const dt = Math.max(0, Math.min(0.1, (timestamp - last) / 1000));
    last = timestamp;
    state.seconds += dt;

    const galaxy = isGalaxy();
    if (!galaxy) {
      if (!state.paused) state.days += dt * state.speed;
      updateSystem(system, state.days, state.seconds, (state.selected?.parent ?? state.selected)?.id);
    }

    stepCamera(cam);
    background(ctx, cam);
    if (galaxy) {
      galaxyRenderer ??= createGalaxyView();
      onHits(galaxyRenderer(ctx, cam, state));
    } else {
      onHits(drawScene(ctx, cam, system, state));
      clock.tick();
    }
  }

  function tick(timestamp) {
    const current = pending;
    frame(timestamp);
    if (pending === current) pending = requestFrame(tick);
  }

  return {
    start() {
      if (pending !== null) return;
      last = now();
      pending = requestFrame(tick);
    },
    stop() {
      if (pending === null) return;
      cancelFrame(pending);
      pending = null;
    },
    frame,
  };
}
