import { facilities } from "../systems/survival/facilities.ts";
import { survivalCellCoordinates as cellCoordinates } from "../systems/survival/survivalBiomes.ts";
import { SIZE } from "./config.js";
import {
  drawAutomationFacility,
  drawEarlyRitualFacility,
} from "./ritualFacilityArt.js";
import { tilePoint } from "./worldMap.js";

export function createRendererStructures(deps, links) {
  const { ctx, getState, castShadow, fenceNeighbors, getTerrainHelpers } = deps;
  // Tile-key coordinates do not change when a structure opens or is rebuilt.
  const positions = new Map();
  function structurePosition(id) {
    if ((typeof id !== "string" && typeof id !== "number") || Object.is(id, -0))
      return tilePoint(id);
    let at = positions.get(id);
    if (!at) {
      at = tilePoint(id);
      // Do not flush a useful cache just because a large build exceeds its cap.
      if (positions.size < 256) positions.set(id, at);
    }
    return at;
  }

  function drawStructure(kind, id) {
    const { survival, dailyClock } = getState();
    const { fenceTexture, flame } = getTerrainHelpers();
    const at = structurePosition(id);
    const { x, y } = at;
    if (!links.inView(x, y)) return;
    if (kind === "floor") {
      links.rect("#543f35", x - 8, y - 8, 16, 16);
      for (let dy = -7; dy < 8; dy += 4) {
        links.rect("#8f6a4b", x - 7, y + dy, 14, 3);
        links.rect("#a68158", x - 6, y + dy, 10, 1);
        links.rect("#6f5140", x + (dy % 3) * 2, y + dy, 1, 3);
        links.rect("#78583f", x + 3, y + dy + 2, 3, 1);
      }
      return;
    }
    if (kind === "torch") {
      links.rect("#493633", x - 2, y - 1, 4, 7);
      links.rect("#9c7851", x - 1, y, 2, 5);
      flame(x, y - 5, "#f8ab62");
      links.rect("#bd925b", x - 2, y + 1, 4, 1);
      return;
    }
    castShadow(x, y + 4, 13, 4, 0.62);
    if (kind === "kamakura_dome" || kind === "taiping_vat") {
      const [tx, ty] = cellCoordinates(id);
      drawEarlyRitualFacility(
        links.rect,
        kind,
        survival.myth.facilitiesByTile?.[`${tx},${ty}`],
        x,
        y,
        survival.age,
      );
      return;
    }
    if (
      kind === "agni_altar" ||
      kind === "baoli_stepwell" ||
      kind === "torii_ward"
    ) {
      const active =
        kind === "agni_altar"
          ? survival.facilityStates[id]?.job === "working"
          : kind === "torii_ward" &&
            survival.myth.facilitiesByTile?.[
              `${Math.floor(x / SIZE)},${Math.floor(y / SIZE)}`
            ]?.wardExpiresDay > dailyClock.day;
      drawAutomationFacility(links.rect, kind, active, flame, x, y);
      return;
    }
    const facility = facilities[kind];
    if (facility && kind !== "miniBeacon") {
      const active = survival.facilityStates?.[id]?.hp > 0;
      links.rect("#20242a", x - 6, y - 7, 12, 11);
      links.rect(active ? facility.color : "#66666c", x - 5, y - 8, 10, 5);
      links.rect("#3f4248", x - 5, y - 2, 10, 5);
      links.rect(facility.color, x - 1, y - 3, 2, 3);
      if (facility.kind === "defense") {
        links.rect("#473b3b", x - 2, y - 13, 4, 5);
        links.rect(facility.color, x - 1, y - 13, 7, 2);
      }
      return;
    }
    if (kind === "researchDesk") {
      links.rect("#513a32", x - 7, y - 8, 14, 12);
      links.rect("#a2704a", x - 8, y - 9, 16, 4);
      links.rect("#d9ae75", x - 7, y - 10, 14, 2);
      links.rect("#b27e56", x - 6, y - 5, 3, 9);
      links.rect("#b27e56", x + 3, y - 5, 3, 9);
      links.rect("#3f484d", x - 4, y - 12, 9, 3);
      links.rect("#e5d3a7", x - 4, y - 12, 8, 2);
      links.rect("#557a72", x, y - 12, 1, 2);
    } else if (kind === "brazier") {
      links.rect("#51474c", x - 7, y - 5, 14, 9);
      links.rect("#9c8b7a", x - 7, y - 5, 14, 2);
      links.rect("#75585a", x - 6, y - 2, 12, 4);
      links.rect("#d58b61", x - 5, y - 4, 10, 2);
      links.rect("#a0958c", x - 5, y + 1, 2, 4);
      links.rect("#a0958c", x + 3, y + 1, 2, 4);
      flame(x, y - 6, "#ffd383", 1.25);
    } else if (kind === "emberBrazier") {
      links.rect("#242031", x - 8, y - 7, 16, 11);
      links.rect("#6c5355", x - 8, y - 7, 16, 2);
      links.rect("#444050", x - 6, y - 3, 12, 5);
      links.rect("#9c5f4e", x - 5, y - 5, 10, 2);
      flame(x - 3, y - 8, "#ff8a4c", 0.85);
      flame(x + 3, y - 8, "#ffc06f", 0.85);
    } else if (kind === "miniBeacon") {
      links.rect("#2a2638", x - 8, y, 16, 5);
      links.rect("#4f4553", x - 6, y - 11, 12, 13);
      links.rect("#85706d", x - 4, y - 10, 2, 11);
      links.rect("#b07a61", x - 7, y - 13, 14, 3);
      links.rect("#f5a45f", x - 5, y - 12, 10, 1);
      flame(x, y - 15, "#ff8650", 1.55);
    } else if (kind === "wall") {
      links.rect("#44342e", x - 8, y - 10, 16, 16);
      links.rect("#bd9062", x - 7, y - 11, 14, 4);
      for (let dy = -6; dy <= 2; dy += 4) {
        links.rect("#856448", x - 7, y + dy, 14, 3);
        links.rect("#a58257", x - 6, y + dy, 9, 1);
        links.rect("#5f453a", x + (dy === -2 ? 2 : -3), y + dy, 1, 3);
      }
    } else if (kind === "fence" || kind === "gate") {
      at.cell ??= cellCoordinates(id);
      const [tx, ty] = at.cell;
      const rails = fenceTexture(
        kind,
        fenceNeighbors(tx, ty),
        kind === "gate" && Boolean(survival.open[id]),
      );
      ctx.drawImage(rails, x - 8, y - 8);
    } else if (kind === "coop") {
      links.rect("#5b443b", x - 7, y - 9, 14, 14);
      links.rect("#b88f61", x - 6, y - 5, 12, 8);
      links.rect("#372d34", x - 2, y - 3, 4, 7);
      links.rect("#754c4b", x - 9, y - 10, 18, 4);
      links.rect("#9c6562", x - 7, y - 13, 14, 4);
      links.rect("#c48b75", x - 4, y - 15, 8, 3);
      links.rect("#caa674", x - 3, y + 4, 6, 2);
      links.rect("#dfaa83", x - 3, y - 14, 5, 1);
      links.rect("#573b44", x - 7, y - 8, 14, 1);
      links.rect("#907052", x - 5, y - 5, 1, 8);
      links.rect("#907052", x + 4, y - 5, 1, 8);
      links.rect("#d7b480", x - 5, y - 2, 2, 2);
    } else if (kind === "bed") {
      links.rect("#5b443d", x - 7, y - 5, 14, 10);
      links.rect("#b56960", x - 2, y - 4, 8, 7);
      links.rect("#cfad8f", x - 6, y - 4, 4, 7);
      links.rect("#f0d6af", x - 6, y - 3, 3, 4);
      links.rect("#e3987d", x + 1, y - 4, 1, 7);
      links.rect("#8b504e", x - 1, y + 2, 6, 1);
    }
  }

  return { drawStructure };
}
