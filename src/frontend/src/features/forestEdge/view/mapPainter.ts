import { wildlife, wind } from "../sim/ecology";
import {
  type ForestState,
  type Point,
  belt,
  landmarks,
  rocks,
  trees,
} from "../sim/state";
import { drawTidemantleAlderfly } from "./alderflyTidemantle";
import { drawAmberhookAmbushBug } from "./amberhookAmbushBug";
import { drawAmberstripeBrookLoach } from "./amberstripeBrookLoach";
import { drawAshmossJumpingSlug } from "./ashmossJumpingSlug";
import { drawBerryHoverfly } from "./berryHoverfly";
import { drawBerrybreastPurpleFinch } from "./berrybreastPurpleFinch";
import { drawBirchrudderBeaver } from "./birchrudderBeaver";
import { drawBrackenbandMillipede } from "./brackenbandMillipede";
import { drawBronzepitPineWeevil } from "./bronzepitPineWeevil";
import { makeCavern } from "./cavernArt";
import { drawCinderbackSparrow } from "./cinderbackSparrow";
import { drawCinderstripeCheckeredBeetle } from "./cinderstripeCheckeredBeetle";
import { drawCopperloopInchworm } from "./copperloopInchworm";
import { drawGround } from "./drawGround";
import { drawNocturnalWildlife } from "./drawNocturnalWildlife";
import { drawShallowWaterLife } from "./drawShallowWaterLife";
import { drawEast, drawHerdTrail } from "./eastArt";
import { drawEmberbibStickleback } from "./emberbibStickleback";
import { drawEmberrimPaintedTurtle } from "./emberrimPaintedTurtle";
import { drawFernshadeDaggerCaterpillar } from "./fernshadeDaggerCaterpillar";
import { drawFlintgreenGroundBeetle } from "./flintgreenGroundBeetle";
import { drawFrostbrindleClearwing } from "./frostbrindleClearwing";
import { drawFrostgiltJumpingSpider } from "./frostgiltJumpingSpider";
import { drawFrostmaskRaccoon } from "./frostmaskRaccoon";
import { drawFrostspotLadybird } from "./frostspotLadybird";
import { drawFrostveilTundraSwans } from "./frostveilTundraSwans";
import { drawIvoryedgeMourningCloak } from "./ivoryedgeMourningCloak";
import { drawIvorytailJunco } from "./ivorytailJunco";
import { drawLichenBibFlycatcher } from "./lichenBibFlycatcher";
import { makeDetails } from "./mapDetails";
import { makeProps } from "./mapProps";
import { drawMosswakeRiverOtter } from "./mosswakeRiverOtter";
import { drawOchrecapWoodpecker } from "./ochrecapWoodpecker";
import { drawPalesailMayfly } from "./palesailMayfly";
import { drawPewterRibbonLeech } from "./pewterRibbonLeech";
import { tileSize as S, center, makeRect, rand } from "./pixelArt";
import { drawReedglassNurseries } from "./reedglassArt";
import { drawRidgethreadLizard } from "./ridgethreadLizard";
import { drawRimecrestSkunk } from "./rimecrestSkunk";
import { drawRimewhiskMarmot } from "./rimewhiskMarmot";
import { drawRussetTipSawflies } from "./russetTipSawfly";
import { drawSedgecheekPika } from "./sedgecheekPika";
import { drawSiltbrowWoodcock } from "./siltbrowWoodcock";
import { drawSlatebeltKingfisher } from "./slatebeltKingfisher";
import { drawSlategorgeHarlequin } from "./slategorgeHarlequin";
import { drawTarnstripeGarterSnake } from "./tarnstripeGarterSnake";
import { makeWaterDetails } from "./waterArt";

function propAtlas(context: CanvasRenderingContext2D) {
  const size = 48;
  const columns = 8;
  const atlas = document.createElement("canvas");
  atlas.width = columns * size;
  atlas.height =
    Math.ceil((trees.length + belt.length + rocks.length + 3) / columns) * size;
  const staging = atlas.getContext("2d")!;
  const props = makeProps(makeRect(staging));
  let index = 0;
  return (cell: Point, draw: (props: ReturnType<typeof makeProps>) => void) => {
    const sx = (index % columns) * size;
    const sy = Math.floor(index / columns) * size;
    index++;
    const [x, y] = center(cell);
    const left = x - 24;
    const top = y - 34;
    staging.setTransform(1, 0, 0, 1, sx - left, sy - top);
    draw(props);
    return () =>
      context.drawImage(atlas, sx, sy, size, size, left, top, size, size);
  };
}

export function makePainter(
  canvas: HTMLCanvasElement,
  body: "deer" | "hero" = "hero",
) {
  const ctx = canvas.getContext("2d")!;
  const terrain = document.createElement("canvas");
  terrain.width = canvas.width;
  terrain.height = canvas.height;
  drawGround(terrain);
  const rect = makeRect(ctx);
  const cavern = makeCavern(rect, body);
  const water = makeWaterDetails(rect);
  const { stump, post, sprite } = makeProps(rect);
  const { farm, plants, windStreaks } = makeDetails(rect);
  const cache = propAtlas(ctx);
  const staticTrees = trees.map((cell) => ({
    y: cell.y,
    run: cache(cell, ({ pine }) => pine(cell, (cell.x + cell.y) % 3)),
  }));
  const beltTrees = belt.map((cell, i) =>
    cache(cell, ({ pine }) => pine(cell, i % 3, true)),
  );
  const staticRocks = rocks.map((cell) => ({
    y: cell.y,
    run: cache(cell, ({ rock }) => rock(cell)),
  }));
  const ridgePost = cache(landmarks.ridge, ({ post }) =>
    post(landmarks.ridge, "#9d8459"),
  );
  const dayCabin = cache(landmarks.home, ({ cabin }) => cabin(true));
  const nightCabin = cache(landmarks.home, ({ cabin }) => cabin(false));
  function sortProps(state: ForestState) {
    const night = !!state.night;
    const air = wind(state);
    const props: { y: number; run: (tick: number) => void }[] = [
      ...staticTrees,
      ...belt.map((cell, i) => ({
        y: cell.y,
        run: state.cuts[i]
          ? () =>
              stump(
                cell,
                body === "deer" ? 0 : state.day - state.cuts[i],
                state.saplings[i],
              )
          : beltTrees[i],
      })),
      ...staticRocks,
      { y: landmarks.home.y, run: night ? nightCabin : dayCabin },
      {
        y: landmarks.board.y,
        run: (tick) => post(landmarks.board, "#9d8459", true, tick, air),
      },
      {
        y: landmarks.lookout.y,
        run: (tick) => post(landmarks.lookout, "#b79a67", true, tick, air),
      },
      { y: landmarks.ridge.y, run: ridgePost },
      {
        y: state.player.y + 0.2,
        run: (tick) => sprite(body, state.player, tick),
      },
      ...wildlife(state).map((a) => ({
        y: a.y + 0.1,
        run: (tick: number) => sprite(a.kind, a, tick),
      })),
    ];
    return props.sort((a, b) => a.y - b.y);
  }
  // ForestSession publishes detached snapshots; animation only advances the drawing clock.
  let lastDepthState: ForestState | undefined;
  let sortedProps: ReturnType<typeof sortProps> = [];
  return function draw(
    state: ForestState,
    selected: Point | null,
    tick: number,
    flowing?: boolean,
    trail: Point[] = [],
  ) {
    const { chamber } = state.water;
    if (chamber.visit) {
      cavern(chamber.visit, chamber, selected, tick);
      return;
    }
    ctx.drawImage(terrain, 0, 0);
    water(state, tick);
    drawEmberrimPaintedTurtle(rect, state, tick);
    drawEmberbibStickleback(rect, state, tick);
    drawMosswakeRiverOtter(rect, state, tick);
    drawPalesailMayfly(rect, state, tick);
    drawShallowWaterLife(rect, state, tick);
    drawSlategorgeHarlequin(rect, state, tick);
    drawBirchrudderBeaver(rect, state, tick);
    drawAmberstripeBrookLoach(rect, state, tick);
    drawFrostveilTundraSwans(rect, state, tick);
    drawReedglassNurseries(rect, state, tick);
    drawPewterRibbonLeech(rect, state, tick);
    for (const track of state.tracks) {
      const x = track.x * S + S / 2;
      const y = track.y * S + S / 2;
      const color = track.kind === "wolf" ? "#9faf9f" : "#cfac70";
      rect(color, x - 2, y + 1, 2, 2);
      rect(color, x + 2, y - 2, 1, 2);
    }
    if (flowing !== undefined) drawEast(rect, flowing, tick);
    farm(state);
    plants(state);
    drawCinderstripeCheckeredBeetle(rect, state, tick);
    windStreaks(state, tick);
    if (selected) {
      const x = selected.x * S;
      const y = selected.y * S;
      rect("#e0c581", x + 1, y + 1, 4, 1);
      rect("#e0c581", x + 1, y + 1, 1, 4);
      rect("#e0c581", x + 11, y + 14, 4, 1);
      rect("#e0c581", x + 14, y + 11, 1, 4);
    }
    const night = !!state.night;
    if (state !== lastDepthState) {
      sortedProps = sortProps(state);
      lastDepthState = state;
    }
    for (const prop of sortedProps) prop.run(tick);
    drawRussetTipSawflies(rect, state, tick);
    drawCopperloopInchworm(rect, state, tick);
    if (body === "deer") {
      const [x, y] = center(state.player);
      rect("#ffe69c", x - 3, y - 18, 7, 2);
      rect("#ffe69c", x - 1, y - 16, 3, 2);
    }
    drawRidgethreadLizard(rect, state, tick);
    drawRimewhiskMarmot(rect, state, tick);
    drawOchrecapWoodpecker(rect, state, tick);
    drawCinderbackSparrow(rect, state, tick);
    drawLichenBibFlycatcher(rect, state, tick);
    drawIvoryedgeMourningCloak(rect, state, tick);
    drawIvorytailJunco(rect, state, tick);
    drawFrostgiltJumpingSpider(rect, state, tick);
    drawFrostmaskRaccoon(rect, state, tick);
    drawFrostspotLadybird(rect, state, tick);
    drawBronzepitPineWeevil(rect, state, tick);
    drawTidemantleAlderfly(rect, state, tick);
    drawFlintgreenGroundBeetle(rect, state, tick);
    drawTarnstripeGarterSnake(rect, state, tick);
    drawSedgecheekPika(rect, state, tick);
    if (trail.length) drawHerdTrail(rect, tick, trail);
    if (night) {
      drawNocturnalWildlife(rect, state, tick);
      rect("rgba(19,32,48,.43)", 0, 0, canvas.width, canvas.height);
      const [x, y] = center(landmarks.home);
      rect("rgba(235,164,74,.14)", x - 15, y - 13, 34, 26);
      rect("#e7b875", x + 5, y - 4, 3, 3);
      for (let i = 0; i < 11; i++) {
        const X = (i * 47 + 53) % canvas.width;
        const Y = (i * 31 + 95) % canvas.height;
        if (rand(i, 3, 8) + Math.sin(tick * 2 + i) * 0.2 > 0.65)
          rect("#b6ac79", X, Y, 1, 1);
      }
    }
    drawSlatebeltKingfisher(rect, state, tick);
    drawBrackenbandMillipede(rect, state, tick);
    drawBerryHoverfly(rect, state, tick);
    drawBerrybreastPurpleFinch(rect, state, tick);
    drawSiltbrowWoodcock(rect, state, tick);
    drawAshmossJumpingSlug(rect, state, tick);
    drawRimecrestSkunk(rect, state, tick);
    drawAmberhookAmbushBug(rect, state, tick);
    drawFrostbrindleClearwing(rect, state, tick);
    drawFernshadeDaggerCaterpillar(rect, state, tick);
  };
}
