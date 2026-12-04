import events from "../../data/mythEvents.json";
import facilities from "../../data/mythFacilities.json";
import trees from "../../data/mythTrees.json";
import catalog from "../../data/survivalCatalog.json";
import {
  mythFacilityFrame,
  mythItemFrame,
  mythItemIds,
  mythTreeFrame,
  mythWeatherFrame,
} from "../textures/mythSpriteBakery";
import type { ShowcaseSample } from "./ShowcaseFrames";

export const mythTreeIds = new Set(trees.map(({ id }) => id));
export const mythFacilityIds = new Set(facilities.map(({ id }) => id));
export const mythShowcaseItemIds = new Set(mythItemIds);
const stock = Object.values(catalog).flatMap((group) =>
  group.filter((row) => row[1] === "stock"),
);
const names = new Map(stock.map((row) => [row[2], row[3]]));

export function mythShowcaseRows(): ShowcaseSample[] {
  const rows: ShowcaseSample[] = [];
  for (const { id, name } of trees) {
    for (const night of [false, true])
      rows.push({
        label: `${name} · ${night ? "Night" : "Day"}`,
        frames: 4,
        frame: (f) => mythTreeFrame(id, night, f)!,
      });
  }
  for (const { id, name } of facilities) {
    for (const active of [false, true])
      rows.push({
        label: `${name} · ${active ? "Active" : "Idle"}`,
        frames: 4,
        frame: (f) => mythFacilityFrame(id, active, f)!,
      });
  }
  for (const id of mythItemIds)
    rows.push({
      label: names.get(id)!,
      frames: 1,
      frame: () => mythItemFrame(id)!,
    });
  for (const event of events) {
    if (event.kind === "weather")
      rows.push({
        label: event.name,
        frames: 4,
        frame: (f) => mythWeatherFrame(event.id, f)!,
      });
  }
  return rows;
}
