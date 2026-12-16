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
import { SIZE } from "./config.js";

const halfTile = SIZE / 2;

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
  const paintRestCorner = () => drawRestMat(links.rect, campX, campY);
  const paintStakes = () =>
    drawStakeRing(links.rect, campX, campY, hearth.stakeInnerTiles * SIZE);
  const paintTrough = () => drawFeedingTrough(links.rect, campX + 1, campY + 1);
  let beaconX = 0;
  let beaconY = 0;
  let lightBeacon;
  let feeder;
  const paintBeacon = () => {
    links.rect("#80684e", beaconX - 2, beaconY, 4, 11);
    lightBeacon?.(beaconX, beaconY, "#f4bb73", 0.7);
  };
  const paintBerryFeeder = () =>
    drawBerryFeeder(links.rect, feeder.x, feeder.y);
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
        const x = spot.x * SIZE + halfTile;
        const y = spot.y * SIZE + halfTile;
        if (links.inView(x, y)) {
          drawIceFishingHole(
            ctx,
            x,
            y,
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
    const x = camp.x * SIZE + halfTile;
    const y = camp.y * SIZE + halfTile;
    if (!survival || links.inView(x, y, campMargin)) {
      if (survival) {
        drawCampDais(links.rect);
        campX = x;
        campY = y;
        if (campProjectDone("restCorner"))
          drawCampProject("restCorner", paintRestCorner);
        for (const id of hearthFixtures) {
          if (campProjectDone(id)) drawCampProject(id, fixturePainters.get(id));
        }
      }
      if (!survival || survival.fuel > 0) flame(x, y, "#f49a59");
      else links.rect("#605658", x - 5, y, 10, 3);
      if (survival && campProjectDone("watchPyre")) {
        beaconX = (camp.x + hearth.beaconOffsetTiles[0]) * SIZE + halfTile;
        beaconY = (camp.y + hearth.beaconOffsetTiles[1]) * SIZE + halfTile - 9;
        lightBeacon = survival.fuel > 0 ? flame : undefined;
        drawCampProject("watchPyre", paintBeacon);
      }
      if (survival && campProjectDone("stakes")) {
        drawCampProject("stakes", paintStakes);
      }
      if (survival && campProjectDone("feedingTrough")) {
        drawCampProject("feedingTrough", paintTrough);
      }
      if (survival && campProjectDone("berryFeeder")) {
        feeder = campProjectPoint("berryFeeder");
        drawCampProject("berryFeeder", paintBerryFeeder);
      }
    }
    if (mode === "adventure") {
      for (let i = 0; i < altars.length; i++) links.altarDraw(altars[i], i);
      links.gateDraw();
      const px = core.x * SIZE + halfTile;
      const py = core.y * SIZE + halfTile;
      links.rect("#9a7774", px - 7, py + 2, 14, 5);
      flame(px, py - 4, "#ffaf72");
    } else if (survival) {
      links.drawPlots();
      links.drawGroundItems();
    }
  }

  return { drawWorldScenery };
}
