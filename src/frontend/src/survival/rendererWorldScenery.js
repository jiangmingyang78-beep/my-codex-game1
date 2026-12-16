import { drawIceFishingHole } from "../game/textures/iceFishingArt.ts";
import {
  drawBerryFeeder,
  drawFeedingTrough,
  drawHearthFixtures,
  drawRestMat,
  drawStakeRing,
} from "../game/textures/survivalCampProjectArt.ts";
import { hearth } from "../systems/survival/campProjects.ts";
import { drawCampDais } from "./campDaisArt";
import { hearthFixtures } from "./campTechAndCraft.js";
import { SIZE, point } from "./config.js";

// Leave room for project sprites and their short build-bounce animation.
const campMargin =
  Math.max(hearth.stakeInnerTiles, ...hearth.beaconOffsetTiles.map(Math.abs)) *
    SIZE +
  32;

export function createRendererWorldScenery(deps, links) {
  const {
    ctx,
    camp,
    altars,
    core,
    paintElementRect,
    rainArt,
    spawnView,
    drawRaidMarker,
    campProjectDone,
    campProjectPoint,
    drawCampProject,
    getFishingState,
    drawFishingSplash,
  } = deps;
  let campX = 0;
  let campY = 0;
  const fixturePainters = new Map(
    hearthFixtures.map((id) => {
      const built = (key) => key === id;
      return [id, () => drawHearthFixtures(links.rect, campX, campY, built)];
    }),
  );
  function drawWorldScenery(
    survival,
    mode,
    phase,
    tick,
    reducedMotion,
    frameDt,
    snowTracks,
    elementMarks,
    flame,
  ) {
    if (survival) {
      elementMarks.draw(paintElementRect, spawnView());
      drawRaidMarker();
      const { fishing, fishingSpot, fishingSpots } = getFishingState();
      for (const spot of fishingSpots) {
        const at = point(spot.x, spot.y);
        if (links.inView(at.x, at.y)) {
          drawIceFishingHole(
            ctx,
            at.x,
            at.y,
            spot === fishingSpot ? fishing.phase : "idle",
            tick,
            reducedMotion,
          );
        }
      }
      drawFishingSplash(ctx, tick, reducedMotion);
    }
    if (survival) rainArt.updateAndDraw(ctx, phase === "play" ? frameDt : 0);
    for (const mark of snowTracks) {
      const alpha = Math.max(0, 1 - (tick - mark.born) / 6);
      if (alpha > 0) {
        ctx.globalAlpha = alpha * 0.55;
        links.rect("#617889", Math.floor(mark.x), Math.floor(mark.y), 3, 2);
      }
    }
    ctx.globalAlpha = 1;
    const c = point(camp.x, camp.y);
    if (!survival || links.inView(c.x, c.y, campMargin)) {
      if (survival && campProjectDone("restCorner")) {
        drawCampProject("restCorner", () => drawRestMat(links.rect, c.x, c.y));
      }
      if (survival) {
        drawCampDais(links.rect);
        campX = c.x;
        campY = c.y;
        for (const id of hearthFixtures) {
          if (campProjectDone(id)) drawCampProject(id, fixturePainters.get(id));
        }
      }
      if (!survival || survival.fuel > 0) flame(c.x, c.y, "#f49a59");
      else links.rect("#605658", c.x - 5, c.y, 10, 3);
      if (survival && campProjectDone("watchPyre")) {
        const p = point(
          camp.x + hearth.beaconOffsetTiles[0],
          camp.y + hearth.beaconOffsetTiles[1],
        );
        drawCampProject("watchPyre", () => {
          links.rect("#80684e", p.x - 2, p.y - 9, 4, 11);
          if (survival.fuel > 0) flame(p.x, p.y - 9, "#f4bb73", 0.7);
        });
      }
      if (survival && campProjectDone("stakes")) {
        drawCampProject("stakes", () =>
          drawStakeRing(links.rect, c.x, c.y, hearth.stakeInnerTiles * SIZE),
        );
      }
      if (survival && campProjectDone("feedingTrough")) {
        drawCampProject("feedingTrough", () =>
          drawFeedingTrough(links.rect, c.x + 1, c.y + 1),
        );
      }
      if (survival && campProjectDone("berryFeeder")) {
        const feeder = campProjectPoint("berryFeeder");
        drawCampProject("berryFeeder", () =>
          drawBerryFeeder(links.rect, feeder.x, feeder.y),
        );
      }
    }
    if (mode === "adventure") {
      for (let i = 0; i < altars.length; i++) links.altarDraw(altars[i], i);
      links.gateDraw();
      const p = point(core.x, core.y);
      links.rect("#9a7774", p.x - 7, p.y + 2, 14, 5);
      flame(p.x, p.y - 4, "#ffaf72");
    } else if (survival) {
      links.drawPlots();
      links.drawGroundItems();
    }
  }

  return { drawWorldScenery };
}
