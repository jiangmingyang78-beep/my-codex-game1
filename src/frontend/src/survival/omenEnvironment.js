import { compass, gap } from "../systems/omens/field.js";
export function observationEnvironment(run, terrain) {
  let observationKey = "";
  let observed = null;
  function environment(p, time) {
    const k = [
      run.survival.seed,
      run.obstacleVersion,
      p.x,
      p.y,
      time.weather,
      time.window,
      time.night,
      time.season,
    ].join("/");
    if (observationKey !== k) {
      observationKey = k;
      const water =
        run.isSurvivalNearWater(p.x, p.y) ||
        run.getFishingState().fishingSpots.some((q) => gap(q, p) <= 2);
      const tree = compass("CloudQi", p, terrain).cells.length > 0;
      const rock = compass("LeyLine", p, terrain).good;
      observed = {
        water,
        tree,
        rock,
        place: water
          ? "shore"
          : rock
            ? "quarry"
            : tree
              ? "trees"
              : "open ground",
      };
    }
    return { ...time, ...observed };
  }

  return environment;
}

export function installSurveyInspector(run, pos, walk) {
  if (new URLSearchParams(location.search).get("omenDebug") === "1") {
    Object.defineProperty(window, "emberwoodSurvey", {
      configurable: true,
      value: Object.freeze({
        snapshot: () =>
          structuredClone({
            world: run.survival?.seed,
            daySeconds: run.DAY_SECONDS,
            position: pos(),
            hero: { x: run.player.x, y: run.player.y },
            camera: { x: run.camera.x, y: run.camera.y },
            phase: run.phase,
            journal: run.survival?.omens,
          }),
        walkable: walk,
      }),
    });
  }
}
