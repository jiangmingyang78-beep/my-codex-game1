import { dataFiles } from "@/core/gameData";
import mythEvents from "../../data/mythEvents.json";
import mythFacilitiesData from "../../data/mythFacilities.json";
import mythTreesData from "../../data/mythTrees.json";
import plants from "../../data/plants.json";
import catalog from "../../data/survivalCatalog.json";
import {
  type Overlay,
  facilitySprite,
  frames,
  overlay,
  paint,
  playerSprite,
} from "../textures/Art";
import {
  type Ground,
  autotile,
  entries,
  itemSprite,
  terrain,
} from "../textures/ItemIconBakery";
import { monsterSprite, propSprite } from "../textures/MonsterSprites";
import { normals } from "../textures/NormalMapBaker";
import { Surface } from "../textures/PixelDrawPrimitives";
import { finish } from "../textures/SpritePaint";
import {
  mythFacilityFrame,
  mythItemFrame,
  mythItemIds,
  mythTreeFrame,
  mythWeatherFrame,
} from "../textures/mythSpriteBakery";
import type { ShowcaseSample } from "./ShowcaseFrames";

const mythTreeIds = new Set(mythTreesData.map(({ id }) => id));
const mythFacilityIds = new Set(mythFacilitiesData.map(({ id }) => id));
const mythShowcaseItemIds = new Set(mythItemIds);
const mythItemNames = new Map(
  Object.values(catalog)
    .flatMap((group) => group.filter((row) => row[1] === "stock"))
    .map((row) => [row[2], row[3]]),
);

function mythShowcaseRows(): ShowcaseSample[] {
  const rows: ShowcaseSample[] = [];
  for (const { id, name } of mythTreesData)
    for (const night of [false, true])
      rows.push({
        label: `${name} · ${night ? "Night" : "Day"}`,
        frames: 4,
        frame: (f) => mythTreeFrame(id, night, f)!,
      });
  for (const { id, name } of mythFacilitiesData)
    for (const active of [false, true])
      rows.push({
        label: `${name} · ${active ? "Active" : "Idle"}`,
        frames: 4,
        frame: (f) => mythFacilityFrame(id, active, f)!,
      });
  for (const id of mythItemIds)
    rows.push({
      label: mythItemNames.get(id)!,
      frames: 1,
      frame: () => mythItemFrame(id)!,
    });
  for (const event of mythEvents)
    if (event.kind === "weather")
      rows.push({
        label: event.name,
        frames: 4,
        frame: (f) => mythWeatherFrame(event.id, f)!,
      });
  return rows;
}
export const groups = [
  "Materials",
  "Terrain",
  "Overlays",
  "Player",
  "Creatures",
  "Resources",
  "Facilities",
  "Items",
  "Mythology",
];
function pixels(img: ImageData, solid = false) {
  const s = new Surface(img.width);
  s.image.data.set(img.data);
  const pair = finish(s);
  if (solid) pair._n.getContext("2d")!.putImageData(normals(img, true), 0, 0);
  return pair;
}
export function catalogRows(group: number, variant = 0): ShowcaseSample[] {
  if (group === 8) return mythShowcaseRows();
  const rows: ShowcaseSample[] = [];
  const add = (
    label: string,
    frame: ShowcaseSample["frame"],
    frames?: number,
  ) => rows.push({ label, frame, frames });
  if (group === 0)
    frames.forEach((id, i) => add(id, () => pixels(paint(i), i < 4), 1));
  if (group === 1)
    for (const id of Object.keys(terrain) as Ground[])
      for (let m = 0; m < 16; m++)
        add(
          `${id} · ${m}`,
          (f) => pixels(autotile(id, m, variant, f & 3), true),
          4,
        );
  if (group === 2)
    for (const id of [
      "wet",
      "burning",
      "scorched",
      "frost",
      "melt",
      "coverage",
    ] as Overlay[])
      add(id, (f) => pixels(overlay(id, f & 3)), 4);
  if (group === 3)
    for (const dir of ["down", "up", "left", "right"] as const)
      for (const pose of ["idle", "walk", "use"] as const)
        add(`${dir} · ${pose}`, (f) => playerSprite(dir, pose, f, "cloak"));
  if (group === 4)
    for (const id of new Set([
      ...dataFiles.enemies.enemies.map((e) => e.id),
      ...catalog.Creatures.map((row) => row[2]),
      "shadow",
    ]))
      add(id, (f) => monsterSprite(id, 3, f));
  if (group === 5) {
    for (const kind of ["tree", "stump", "bush"] as const)
      add(kind, (f) => propSprite(kind, kind, 3, f));
    for (let t = 1; t <= 5; t++)
      add(`Ore vein ${t}`, (f) => propSprite("rock", "ore", t, f));
    for (const id of new Set([
      ...plants.plants.map((p) => p.id),
      ...catalog.Crops.map((row) => row[2]),
    ])) {
      if (mythTreeIds.has(id)) continue;
      for (let t = 0; t < 4; t++)
        add(`${id} · ${t}`, () => propSprite("crop", id, t, 0), 1);
    }
  }
  if (group === 6)
    for (const id of new Set([
      "camp",
      "cookingPot",
      "furnace",
      "processor",
      "mill",
      "chest",
      "altar",
      ...catalog["Buildable structures"].map((r) => r[2]),
      ...catalog["Fixed facilities"].map((r) => r[2]),
    ])) {
      if (mythFacilityIds.has(id)) continue;
      for (const on of [false, true])
        add(id + (on ? " · Running" : " · Idle"), (f) =>
          facilitySprite(id, on, f, 3),
        );
    }
  if (group === 7)
    for (const id of entries.keys()) {
      if (mythShowcaseItemIds.has(id)) continue;
      const count = /compass/i.test(id) ? 8 : 1;
      add(id, (f) => itemSprite(id, f), count);
    }
  return rows;
}
