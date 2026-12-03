This file is a merged representation of a subset of the codebase, containing specifically included files, combined into a single document by Repomix.

<file_summary>
This section contains a summary of this file.

<purpose>
This file contains a packed representation of a subset of the repository's contents that is considered the most important context.
It is designed to be easily consumable by AI systems for analysis, code review,
or other automated processes.
</purpose>

<file_format>
The content is organized as follows:
1. This summary section
2. Repository information
3. Directory structure
4. Repository files (if enabled)
5. Multiple file entries, each consisting of:
  - File path as an attribute
  - Full contents of the file
</file_format>

<usage_guidelines>
- This file should be treated as read-only. Any changes should be made to the
  original repository files, not this packed version.
- When processing this file, use the file path to distinguish
  between different files in the repository.
- Be aware that this file may contain sensitive information. Handle it with
  the same level of security as you would the original repository.
</usage_guidelines>

<notes>
- Some files may have been excluded based on .gitignore rules and Repomix's configuration
- Binary files are not included in this packed representation. Please refer to the Repository Structure section for a complete list of file paths, including binary files
- Only files matching these patterns are included: src/frontend/src/game/textures/spriteArt.ts, src/frontend/src/game/textures/equipmentIcons.ts, src/frontend/src/game/world/MineRouteMarkers.ts, src/frontend/src/game/world/OldMillLamp.ts, src/frontend/src/game/world/WinterCottage.ts, src/frontend/src/systems/world/worldLayout.ts
- Files matching patterns in .gitignore are excluded
- Files matching default ignore patterns are excluded
- Files are sorted by Git change count (files with more changes are at the bottom)
</notes>

</file_summary>

<directory_structure>
src/
  frontend/
    src/
      game/
        textures/
          equipmentIcons.ts
          spriteArt.ts
        world/
          MineRouteMarkers.ts
          OldMillLamp.ts
          WinterCottage.ts
      systems/
        world/
          worldLayout.ts
</directory_structure>

<files>
This section contains the contents of the repository's files.

<file path="src/frontend/src/game/world/MineRouteMarkers.ts">
import banner from "@/assets/adventure/mine-return-banner.png";
import sign from "@/assets/adventure/mine-route-sign.png";
import type { World } from "@/systems/world/worldTypes";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";

const markers = [
  // Ice Gorge west gate shoulder and the rock face across from its side fork.
  { key: "mine-route-sign", url: sign, x: 134.5, y: 23 },
  { key: "mine-return-banner", url: banner, x: 152.5, y: 21 },
] as const;

export function preloadMineRouteMarkers(scene: Phaser.Scene): void {
  for (const { key, url } of markers) scene.load.image(key, url);
}

export function addMineRouteMarkers(scene: Phaser.Scene, world: World): void {
  const size = world.tileSize;
  for (const { key, x, y } of markers) {
    scene.add
      .image(x * size, y * size, key)
      .setOrigin(0.5, 1)
      .setDepth(entityDepthAt(y * size, world.heightTiles * size));
  }
}
</file>

<file path="src/frontend/src/game/world/OldMillLamp.ts">
import lamp from "@/assets/adventure/old-mill-lamp.png";
import { MILL_BUILDING } from "@/systems/world/worldLayout";
import type { World } from "@/systems/world/worldTypes";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";

const TEXTURE = "adventure-old-mill-lamp";

export function preloadOldMillLamp(scene: Phaser.Scene): void {
  scene.load.image(TEXTURE, lamp);
}

export function addOldMillLamp(scene: Phaser.Scene, world: World): void {
  const { tileSize, heightTiles } = world;
  // Shoulder of the path two tiles west of the building entrance.
  const x = (MILL_BUILDING.x0 - 1.5) * tileSize;
  const y = 24 * tileSize - 1;
  scene.add
    .image(x, y, TEXTURE)
    .setOrigin(32 / 64, 58 / 64)
    .setDepth(entityDepthAt(y, heightTiles * tileSize));
}
</file>

<file path="src/frontend/src/game/world/WinterCottage.ts">
import winterCottage from "@/assets/adventure/winter-cottage.png";
import type { World } from "@/systems/world/worldTypes";
import type Phaser from "phaser";
import { RENDER_DEPTH, entityDepthAt } from "../renderDepth";

const TEXTURE = "adventure-winter-cottage";
// Pixel Buildings, Gable-front cottage, winter southeast view. Native 80 × 76 frame.
const ANCHOR_X = 40 / 80;
const ANCHOR_Y = 53 / 76;

export function preloadWinterCottage(scene: Phaser.Scene): void {
  scene.load.image(TEXTURE, winterCottage);
}

export function addWinterCottage(scene: Phaser.Scene, world: World) {
  const { campfire, tileSize, heightTiles } = world;
  const x = campfire.x;
  const y = campfire.y - 4 * tileSize;
  const image = scene.add
    .image(x, y, TEXTURE)
    .setOrigin(ANCHOR_X, ANCHOR_Y)
    .setDepth(entityDepthAt(y, heightTiles * tileSize));
  const bounds = image.getBounds();

  // Within the roof's bounds, let its opaque pixels cover the body's emissive layer too.
  return (hero: Phaser.GameObjects.Sprite): number => {
    const left = hero.x - hero.originX * hero.displayWidth;
    const top = hero.y - hero.originY * hero.displayHeight;
    return hero.depth < image.depth &&
      left < bounds.right &&
      left + hero.displayWidth > bounds.left &&
      top < bounds.bottom &&
      top + hero.displayHeight > bounds.top
      ? hero.depth + 0.25
      : RENDER_DEPTH.heroFlame;
  };
}
</file>

<file path="src/frontend/src/game/textures/spriteArt.ts">
/** Pixel-art definitions for the generated placeholder sprites. "." is transparent, "o" is outline. */

export interface PixelSprite {
  key: string;
  pattern: string;
  palette: Record<string, string>;
  /** Pixel inside the pattern that sits on the world position (feet / centre). */
  anchorX: number;
  anchorY: number;
}

export const PIXEL_SPRITES: readonly PixelSprite[] = [
  {
    key: "hero",
    anchorX: 6,
    anchorY: 14,
    palette: {
      o: "#1e1d2e",
      f: "#efe6d4",
      s: "#f0c8a0",
      e: "#2a2230",
      p: "#9a5f3c",
      b: "#4a3226",
      d: "#6b4630",
    },
    pattern: `
....oooo....
...offffo...
..offffffo..
..ofssssfo..
..ofessefo..
..offssffo..
.oppppppppo.
.opppppppppo
opbbbbbbbbpo
.opppppppppo
.oppppppppo.
..oppppppo..
..oddooddo..
..obbo.obbo.
..oooo.oooo.
`,
  },
  {
    key: "weasel",
    anchorX: 7,
    anchorY: 7,
    palette: {
      o: "#26202c",
      W: "#e9eef2",
      w: "#b4c2d0",
      e: "#2b1d24",
      n: "#d98a8a",
    },
    pattern: `
...........oo.
..ooooo...oWWo
.oWWWWWooooWeno
oWWWWWWWWWWWWWo
owwWWWWWWWWWwo.
.ooWo..oWo.ooo.
..oo...oo.....
`,
  },
  {
    key: "spider",
    anchorX: 6,
    anchorY: 8,
    palette: { o: "#1a1624", P: "#54406a", p: "#7a5f94", r: "#ff5a4a" },
    pattern: `
o..o....o..o
.o.oooooo.o.
..ooppppoo..
ooPPrPPrPPoo
..oPPPPPPo..
.ooPPPPPPoo.
o..oPPPPo..o
.o..oooo..o.
`,
  },
  {
    key: "enemy_generic",
    anchorX: 6,
    anchorY: 11,
    palette: { o: "#1a1624", A: "#6a7a96", a: "#9bb0c8", r: "#ffb04a" },
    pattern: `
...oooooo...
..oaaaaaao..
.oaarAAraAo.
.oAAAAAAAAo.
.oAAAAAAAAo.
..oAAAAAAo..
..oAAooAAo..
..ooo..ooo..
`,
  },
  {
    key: "node_wood",
    anchorX: 7,
    anchorY: 8,
    palette: { o: "#2a1e1c", w: "#8a6a4a", W: "#b08a5e", b: "#5a4030" },
    pattern: `
....oo....oo..
..oowwoooowwo.
.owwbbwwbbwwo.
oWwbbWwwbbwwwo
.oowwbbwwbboo.
...oooooooo...
`,
  },
  {
    key: "node_stone",
    anchorX: 6,
    anchorY: 8,
    palette: { o: "#2a2c38", S: "#8e98a6", L: "#c4ceda", d: "#5a6272" },
    pattern: `
...oooooo...
..oSSSSLLo..
.oSSSSLLLSo.
oSSSdSSSSSSo
oSSdddSSdSSo
.ooddoooddo.
`,
  },
  {
    key: "node_fiber",
    anchorX: 5,
    anchorY: 9,
    palette: { o: "#4a3f22", y: "#b8a45a", Y: "#e0d082" },
    pattern: `
.o..o...o..
.oo.oo.oo.o
..oyoyoyoyo
..oyYyyYyo.
...oyyyyo..
....ooooo..
`,
  },
  {
    key: "node_berry",
    anchorX: 7,
    anchorY: 9,
    palette: { o: "#173a2c", g: "#2f6a4c", G: "#47885e", R: "#e0485a" },
    pattern: `
...ooooooo....
..oGGgggggo...
.oggRggGggRo..
oGggggRgggggo.
oggRgggggRggo.
.ogggRgggGoo..
..ooggggoo....
....oooo......
`,
  },
  {
    key: "node_ore",
    anchorX: 6,
    anchorY: 8,
    palette: {
      o: "#1c1e2a",
      d: "#4a4e5e",
      D: "#686e82",
      O: "#e0903a",
      b: "#7fa8d8",
    },
    pattern: `
...oooooo...
..oDDDDddo..
.oDDObdddddo
oDDddddbOddo
odddDddddddo
.oddddddddo.
..oooooooo..
`,
  },
  {
    key: "node_herb",
    anchorX: 5,
    anchorY: 9,
    palette: { o: "#173a24", g: "#3f8a4e", G: "#82cb95", w: "#e8f4e0" },
    pattern: `
..o....o....
.oGo..oGo.o.
.oGgo.oGgoGo
..oGgooGgGgo
...oGgGggGo.
....oggGgo..
.....oggo...
.....oooo...
`,
  },
  {
    key: "node_frostcap",
    anchorX: 6,
    anchorY: 8,
    palette: {
      o: "#142a3c",
      B: "#4f8fc4",
      b: "#8cc4ec",
      w: "#e8f4fc",
      s: "#b8c8d4",
    },
    pattern: `
..oooo......
.oBbbBo.oo..
oBbwBBBooBbo
oBBBBBBoBwBBo
.ooBsoooBBBo.
...osoo.osoo.
...ooo..ooo..
`,
  },
  {
    key: "loot_orb",
    anchorX: 4,
    anchorY: 4,
    palette: { o: "#30283a", w: "#ffffff", g: "#e8d8a8" },
    pattern: `
..oooo..
.owwggo.
owwgggoo
owgggggo
oggggggo
oggggggo
.oggggo.
..oooo..
`,
  },
  {
    key: "brazier",
    anchorX: 7,
    anchorY: 9,
    palette: {
      o: "#1e2030",
      S: "#7a8498",
      L: "#aab4c8",
      d: "#4a5266",
      c: "#2a1c1c",
    },
    pattern: `
.oooooooooo...
oSLLLLLLLLSo..
oSccccccccSo..
.oSSSSSSSSo...
..oSSddSSo....
...oSddSo.....
..ooddddoo....
.oSSSSSSSSo...
`,
  },
  {
    key: "campfire_base",
    anchorX: 8,
    anchorY: 8,
    palette: {
      o: "#1e1d2e",
      S: "#8a93a6",
      L: "#bcc6d8",
      w: "#6a4a32",
      W: "#8a6644",
      c: "#2a1c1c",
    },
    pattern: `
...oSLo..oSLo...
..oSSSSooSSSSo..
.oSLoccccccoLSo.
.oSo.wWccWwo.oSo
oSSowwwWWwwwoSSo
oSLowWwwwwWwoLSo
.oSoccwwwwccoSo
.oSSLo.oooo.oSSo
..ooSSSooSSSoo..
....ooo..ooo....
`,
  },
];
</file>

<file path="src/frontend/src/game/textures/equipmentIcons.ts">
const ICON_SIZE = 12;
const PALETTE: Readonly<Record<string, string>> = {
  o: "#181c2b",
  d: "#4a5568",
  i: "#69788c",
  b: "#9fb3c8",
  H: "#e2eef8",
  r: "#ce5141",
  R: "#ff8c38",
  G: "#ffd166",
  w: "#6b4730",
  f: "#c9b393",
  c: "#56c4e8",
};

// Each dot array is 12 x 1-alt' for transparent pixels.
const PATTERNS: Readonly<Record<string, string>> = {
  iron_buckler: `
............
....oooo....
..ooHHbioo..
..oHbiiiio..
.oHboiioido.
.obiiHbiido.
.obibHiiodo.
.odoiiboodo.
..oddiiido..
..ooddddoo..
....oooo....
............
`,
  iron_armor: `
............
..ooo..ooo..
.oHbiooibio.
oHbiHbbibido
ododHbiidodo
.o.oibbid.o.
...oHiiido..
...oibido...
...odiiido..
...oidoido..
....oooo....
............
`,
  iron_helm: `
............
....oooo....
..ooHbbioo..
..oHbbbbio..
.oHbbiiiido.
.oboooooido.
.obiioiiido.
.obiioiidoo.
..oiioiido..
..oddoiddo..
...oo.ooo...
............
`,
  iron_boots: `
............
........ooo.
.....ooofffo
....offfbbdo
....obidbdo.
....obidbdo.
..ooobidbdo.
.oHbbiiido..
oHbbiidddo..
obdddddddo..
.oooooooo...
............
`,
  iron_spear: `
..........o.
.........oHo
.......ooHbo
......oHbbdo
......obddo.
.....owo....
....owo.....
...owo......
..owo.......
.owo........
owo.........
.o..........
`,
  iron_blade: `
............
........oo..
.......oHro.
......oibrro
.....oibdro.
....oibidro.
....oiddro..
...obooo....
..owowo.....
.owoo.......
.oo.........
............
`,
  fur_cloak: `
............
....oooo....
...offffo...
..offooffo..
..ofwffwfo..
.owwwfwwwwo.
.owwfwfwwdo.
.owwfwfwwdo.
owwfwwfwwwdo
owffwwwwfwdo
.oooooooooo.
............
`,
  lantern: `
............
.....oo.....
....oHio....
...ooiooo...
..oHbbbbio..
...obdiio...
...oboRio...
...oboGio...
...obGRio...
...oHbiio...
..oibidddo..
...oooooo...
`,
  ember_lantern: `
.....oo.....
....oHbo....
...oHooio...
..oHbcibio..
.ooHbbbbioo.
.obodRdobdo.
.oboRGRobdo.
.oboGHRobdo.
.oboRGRobdo.
..oHbcibio..
.ooHbiiioo..
...oooooo...
`,
};

const iconUrls = new Map<string, string>();

export function getEquipmentIconUrl(itemId: string): string | null {
  if (typeof document === "undefined" || !Object.hasOwn(PATTERNS, itemId)) {
    return null;
  }
  const cached = iconUrls.get(itemId);
  if (cached !== undefined) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = ICON_SIZE;
  canvas.height = ICON_SIZE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;

  const rows = PATTERNS[itemId].trim().split("\n");
  for (const [y, row] of rows.entries()) {
    for (let x = 0; x < row.length; x++) {
      const color = PALETTE[row[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }

  const url = canvas.toDataURL();
  iconUrls.set(itemId, url);
  return url;
}
</file>

<file path="src/frontend/src/systems/world/worldLayout.ts">
import type { RegionBounds, TILE } from "./worldTypes";

interface TilePoint {
  x: number;
  y: number;
}

interface TerrainRect {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  tile: keyof typeof TILE;
}

interface NodePlan {
  idPrefix: string;
  itemId: string;
  count: number;
  yield: number;
  maxX?: number;
}

interface RegionLayout {
  bounds: RegionBounds;
  terrain: readonly TerrainRect[];
  trees?: { density: number; maxX: number; denseEdges?: boolean };
  nodes?: readonly NodePlan[];
  nodeArea?: { minX?: number; campDistance?: readonly [number, number] };
  gate?: {
    tiles: readonly TilePoint[];
    interactAt: TilePoint;
    reserveOffset?: TilePoint;
  };
  relay?: TilePoint;
  beacon?: TilePoint;
  barrels?: readonly TilePoint[];
  mirrorLamps?: readonly TilePoint[];
}

export interface WorldLayout {
  seed: number;
  heroStart: TilePoint;
  campfire: TilePoint;
  renewableWoodTiles: Readonly<Record<string, TilePoint>>;
  spawns: Readonly<Record<string, TilePoint>>;
  regions: readonly RegionLayout[];
}

export const MILL_BUILDING = { x0: 60, y0: 12, x1: 82, y1: 34 };

const pt = (x: number, y: number): TilePoint => ({ x, y });
const rect = (
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  tile: keyof typeof TILE,
): TerrainRect => ({ x0, y0, x1, y1, tile });
const node = (
  idPrefix: string,
  itemId: string,
  count: number,
  yieldCount: number,
): NodePlan => ({ idPrefix, itemId, count, yield: yieldCount });

export const WORLD_LAYOUT: WorldLayout = {
  seed: 0x0e1be2,
  heroStart: pt(17, 26),
  campfire: pt(16, 24),
  renewableWoodTiles: {
    camp_dawn_wood_1: pt(12, 21),
    camp_dawn_wood_2: pt(20, 21),
    camp_dawn_wood_3: pt(12, 27),
    camp_dawn_wood_4: pt(20, 27),
  },
  spawns: {
    camp_edge_weasel: pt(33, 40),
    camp_frost_rat: pt(35, 47),
    camp_woodcutter: pt(40, 42),
    camp_edge_night_a: pt(43, 52),
    camp_edge_night_b: pt(43, 54),
    brook_woodcutter_a: pt(58, 58),
    brook_ash_wolf: pt(70, 62),
    brook_shield_guard: pt(80, 56),
    brook_night_a: pt(86, 68),
    caravan_wolf_a: pt(34, 74),
    caravan_wolf_b: pt(24, 82),
    caravan_alpha: pt(16, 78),
    old_mill_weasel: pt(66, 22),
    old_mill_spider: pt(75, 27),
    old_mill_night_a: pt(92, 40),
    old_mill_night_b: pt(92, 42),
    mill_overseer_spawn: pt(77, 24),
    mill_frost_crow: pt(86, 35),
    mill_ash_wolf: pt(87, 15),
    mill_cinder_husk: pt(89, 30),
    deep_shadow_lynx: pt(106, 18),
    deep_bog_spitter: pt(115, 29),
    deep_ember_wisp: pt(126, 18),
    deep_night_a: pt(128, 36),
    hollow_bog_a: pt(110, 58),
    hollow_lynx: pt(124, 62),
    hollow_matriarch: pt(116, 70),
    ice_gorge_ram: pt(154, 24),
    ice_gorge_shade: pt(162, 29),
    ice_gorge_wisp: pt(146, 18),
    ice_gorge_night_a: pt(168, 34),
    ice_gorge_night_b: pt(168, 16),
    outpost_wisp_a: pt(148, 60),
    outpost_mirror_wisp: pt(160, 64),
    ridge_frozen_guard: pt(188, 22),
    ridge_frozen_guard_b: pt(196, 28),
    ridge_warden: pt(204, 24),
    beacon_keeper_spawn: pt(225, 24),
  },
  regions: [
    {
      bounds: { id: "camp_edge", x0: 0, y0: 0, x1: 47, y1: 63 },
      terrain: [
        rect(2, 2, 46, 61, "snow"),
        rect(6, 14, 26, 14, "path"),
        rect(6, 36, 26, 36, "path"),
        rect(6, 14, 6, 36, "path"),
        rect(26, 14, 26, 36, "path"),
        rect(16, 24, 46, 25, "path"),
        rect(26, 36, 27, 55, "path"),
        rect(26, 54, 47, 55, "path"),
      ],
      trees: { density: 0.14, maxX: 46 },
      nodeArea: { campDistance: [6, 24] },
      nodes: [
        node("camp_edge_wood", "wood", 6, 2),
        node("camp_edge_stone", "stone", 5, 2),
        node("camp_edge_fiber", "fiber", 3, 2),
        node("camp_edge_berry", "berry", 6, 1),
      ],
    },
    {
      bounds: { id: "frozen_brook", x0: 48, y0: 48, x1: 95, y1: 79 },
      terrain: [
        rect(48, 49, 93, 77, "snow"),
        rect(56, 50, 66, 76, "ice"),
        rect(67, 58, 73, 72, "bog"),
        rect(74, 52, 84, 74, "ice"),
        rect(48, 54, 90, 55, "path"),
        rect(48, 68, 56, 69, "path"),
      ],
      trees: { density: 0.08, maxX: 92 },
      nodes: [
        node("brook_wood", "wood", 5, 2),
        node("brook_scrap", "iron_scrap", 3, 1),
      ],
    },
    {
      bounds: { id: "burnt_caravan", x0: 0, y0: 64, x1: 47, y1: 95 },
      terrain: [
        rect(3, 66, 47, 93, "snow"),
        rect(12, 68, 47, 70, "path"),
        rect(12, 70, 30, 86, "floor"),
      ],
      barrels: [pt(30, 73), pt(22, 78), pt(18, 82)],
      nodes: [
        node("caravan_resin", "resin", 4, 2),
        node("caravan_pelt", "pelt", 3, 1),
      ],
    },
    {
      bounds: { id: "old_mill", x0: 48, y0: 0, x1: 95, y1: 47 },
      terrain: [
        rect(49, 2, 93, 45, "snow"),
        rect(48, 24, 60, 25, "path"),
        { ...MILL_BUILDING, tile: "wall" },
        rect(61, 13, 81, 33, "floor"),
        rect(60, 24, 60, 25, "floor"),
        rect(67, 18, 68, 19, "wall"),
        rect(67, 28, 68, 29, "wall"),
        rect(75, 18, 76, 19, "wall"),
        rect(75, 28, 76, 29, "wall"),
        rect(82, 24, 95, 25, "path"),
      ],
      gate: {
        tiles: [pt(47, 24), pt(47, 25)],
        interactAt: pt(47, 24.5),
        reserveOffset: pt(-2, 0),
      },
      relay: pt(54, 21),
      trees: { density: 0.06, maxX: 92 },
      nodeArea: { minX: 54 },
      nodes: [
        node("old_mill_ore", "ore", 4, 2),
        node("old_mill_stone", "stone", 2, 2),
        node("old_mill_wood", "wood", 2, 2),
        node("old_mill_frostcap", "frostcap", 4, 1),
      ],
    },
    {
      bounds: { id: "deep_woods", x0: 96, y0: 8, x1: 135, y1: 47 },
      terrain: [
        rect(96, 10, 134, 46, "bog"),
        rect(96, 24, 134, 25, "path"),
        rect(114, 25, 115, 47, "path"),
        rect(120, 20, 124, 24, "snow"),
      ],
      relay: pt(122, 22),
      trees: { density: 0.12, maxX: 133 },
      nodes: [
        node("deep_herb", "herb", 5, 1),
        node("deep_resin", "resin", 4, 1),
      ],
    },
    {
      bounds: { id: "herbalist_hollow", x0: 96, y0: 48, x1: 135, y1: 79 },
      terrain: [
        rect(98, 48, 133, 77, "bog"),
        rect(114, 48, 115, 66, "path"),
        rect(108, 62, 124, 72, "snow"),
      ],
      nodes: [
        node("hollow_herb", "herb", 6, 2),
        node("hollow_resin", "resin", 3, 2),
      ],
    },
    {
      bounds: { id: "ice_gorge", x0: 136, y0: 8, x1: 175, y1: 47 },
      terrain: [
        rect(136, 14, 174, 38, "snow"),
        rect(136, 23, 174, 26, "path"),
        rect(148, 16, 152, 20, "wall"),
        rect(158, 30, 162, 34, "wall"),
        rect(154, 26, 155, 47, "path"),
      ],
      gate: { tiles: [pt(135, 24), pt(135, 25)], interactAt: pt(135, 24.5) },
      relay: pt(166, 22),
      nodes: [
        node("gorge_ore", "ore", 4, 2),
        node("gorge_dust", "ember_dust", 3, 1),
      ],
    },
    {
      bounds: { id: "blackened_outpost", x0: 136, y0: 48, x1: 175, y1: 79 },
      terrain: [
        rect(139, 48, 172, 76, "floor"),
        rect(154, 48, 155, 56, "path"),
      ],
      gate: { tiles: [pt(154, 47), pt(155, 47)], interactAt: pt(154.5, 47) },
      mirrorLamps: [pt(146, 58), pt(164, 58), pt(155, 70)],
      nodes: [node("outpost_dust", "ember_dust", 4, 2)],
    },
    {
      bounds: { id: "frost_ridge", x0: 176, y0: 8, x1: 209, y1: 47 },
      terrain: [
        rect(176, 15, 208, 35, "snow"),
        rect(176, 23, 208, 26, "path"),
        rect(184, 18, 198, 20, "wall"),
      ],
      gate: { tiles: [pt(175, 24), pt(175, 25)], interactAt: pt(175, 24.5) },
    },
    {
      bounds: { id: "beacon", x0: 210, y0: 8, x1: 239, y1: 47 },
      terrain: [
        rect(210, 13, 237, 37, "floor"),
        rect(210, 24, 224, 25, "path"),
        rect(229, 24, 230, 25, "fireBase"),
      ],
      beacon: pt(229, 24),
      gate: { tiles: [pt(209, 24), pt(209, 25)], interactAt: pt(209, 24.5) },
    },
  ],
};
</file>

</files>
