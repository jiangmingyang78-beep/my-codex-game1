import { driftAmount } from "../sim/backbay";
import { bayBirdCanFeed, bayBirdWindow } from "../sim/bayBirdHabitat";
import { islandPosition } from "../sim/nest";
import { type ForestState, type Point, balance, points } from "../sim/state";
import {
  type BaySite,
  baySites,
  exposed,
  geography,
  shores,
} from "../sim/waterState";
import { center, type makeRect, rand, tileSize as size } from "./pixelArt";

import { drawFrostbarTeal } from "./frostbarTeal";
import { drawSiltcrownCrane } from "./siltcrownCrane";

const { bay, chamber, habitat, nest, shore } = geography;
const newTrees = points(habitat.groveTrees);

export function makeWaterDetails(rect: ReturnType<typeof makeRect>) {
  const driftRows: Record<BaySite, number[]> = { main: [], west: [], east: [] };
  const bird = (point: Point, tick: number) => {
    const [x, y] = center(point);
    rect("#edd8a6", x - 3, y - 9, 7, 2);
    rect("#a47947", x - 5, y - 10 - (Math.floor(tick * 8) % 2), 3, 2);
    rect("#a47947", x + 3, y - 10, 3, 2);
  };
  const birdFlight = (
    start: Point,
    end: Point,
    through: number,
    tick: number,
  ) => {
    const t = Math.max(0, Math.min(1, through));
    bird(
      {
        x: start.x + (end.x - start.x) * t,
        y: start.y + (end.y - start.y) * t,
      },
      tick,
    );
  };
  return (state: ForestState, tick: number) => {
    const island = islandPosition(state);
    const [ix, iy] = center(island);
    if (state.water.nest.voyage) {
      const from = state.water.nest.berth === "north" ? -1 : 1;
      for (let i = 1; i < 7; i++)
        rect("#67977f", ix + 2 + (i % 2), iy + from * (i * 4 + 4), 14 - i);
    }
    for (const side of shores) {
      const { bank, bed } = shore[side];
      const [x, y] = center(bank);
      if (exposed(state.day, side)) {
        for (let step = bank.x + 1; step <= bed.x; step++) {
          rect("#647566", step * size, y - 4, size, 9);
          rect("#b2a981", step * size + 2, y - 2, size - 4, 4);
        }
      }
      if (state.water.pools[side].nursery) {
        for (let i = 0; i < 6; i++)
          rect("#aca15f", x + 3 + i * 2, y - 6 - (i % 3), 2, 7);
      }
      if (state.water.nest.berth === side && state.water.nest.bound)
        rect("#d4b277", x + 2, y + 1, ix - x, 2);
      else {
        rect("#bc9c64", x - 4, y + 6, 7, 3);
        rect("#594b34", x - 3, y + 7, 4);
      }
      rect("#553e2e", x - 1, y - 9, 4, 16);
      rect("#c2ad79", x - 2, y - 8, 6, 3);
    }
    rect("#4b6e52", ix - 9, iy + 3, 18, 5);
    rect("#7a603a", ix - 7, iy, 15, 5);
    rect("#5c4633", ix - 2, iy - 17, 4, 22);
    rect("#809958", ix - 9, iy - 20, 18, 10);
    rect("#56794b", ix - 11, iy - 13, 20, 5);
    rect("#b18a54", ix + 2, iy - 13, 6, 3);
    const { flight } = state.water.nest;
    if (flight && state.minute <= nest.watchEnd) {
      const end = habitat[flight.side];
      const through =
        (state.minute - nest.takeoff) / (nest.seed - nest.takeoff);
      const well = chamber.high.bank;
      if (flight.side === "south" && through < 0.55)
        birdFlight(island, well, through / 0.55, tick);
      else
        birdFlight(
          flight.side === "south" ? well : island,
          end,
          flight.side === "south" ? (through - 0.55) / 0.45 : through,
          tick,
        );
    }
    const fruitFlight = state.water.habitat.flight;
    if (fruitFlight && state.minute < habitat.birdDepart)
      birdFlight(
        habitat.source,
        habitat[fruitFlight.side],
        (state.minute - habitat.birdTakeoff) /
          (habitat.birdLand - habitat.birdTakeoff),
        tick,
      );
    const birdsActive = bayBirdWindow(state);
    for (const site of baySites) {
      const amount = driftAmount(state, site);
      if (!amount) continue;
      const { x, y } = bay.sites[site];
      const [px, py] = center({ x, y });
      const gathered = state.water.bay.gathered[site];
      rect("#6d6450", px - 11, py - 1, 22, 7);
      const rows = driftRows[site];
      const flecks = amount * 2;
      for (let i = rows.length; i < flecks; i++)
        rows.push(py + 1 + Math.floor(rand(x + i, y, 2) * 5));
      for (let i = 0; i < flecks; i++) {
        rect(
          gathered ? "#82765a" : i % 2 ? "#d8a85e" : "#b8ae8c",
          px - 10 + i * 2,
          rows[i],
          2,
          2,
        );
      }
      if (birdsActive && bayBirdCanFeed(amount, gathered))
        bird({ x: x + 0.1, y }, tick);
    }
    const [wx, wy] = center(bay.fork);
    const split = state.water.bay.valve === "split";
    for (let i = -4; i <= 4; i++) {
      if (!split || Math.abs(i) !== 2)
        rect("#b5a665", wx + i * 2, wy - 5, 2, 9);
    }
    for (const [layer, gate] of [
      ["low", chamber.low.bank],
      ["high", chamber.high.bank],
    ] as const) {
      if (layer === "high" && !state.water.chamber.known) continue;
      const [x, y] = center(gate);
      rect("#535f55", x - 8, y - 8, 16, 10);
      rect(layer === "high" ? "#192d2c" : "#1e3838", x - 5, y - 6, 10, 7);
      rect("#a19375", x - 5, y - 9, 10, 2);
    }
    if (state.water.habitat.growth >= balance.growthDays) {
      for (const tree of newTrees) {
        const [x, y] = center(tree);
        const grown = state.water.habitat.growth === 3;
        rect("#553e2e", x - 1, y - 5, 2, 8);
        rect("#96a669", x - 3, y - (grown ? 12 : 8), 6, grown ? 8 : 5);
      }
    }
    for (const side of shores) {
      const stage = state.water.habitat.patches[side]?.stage;
      if (!stage || stage === "lost") continue;
      const [x, y] = center(habitat[side]);
      rect("#749351", x - 5, y - 4, 10, 6);
      if (stage === "fruit") {
        rect("#ac686a", x - 3, y - 5, 3, 3);
        rect("#be7c6f", x + 1, y - 2, 2, 2);
      }
    }
    drawSiltcrownCrane(rect, state, tick);
    drawFrostbarTeal(rect, state, tick);
  };
}
