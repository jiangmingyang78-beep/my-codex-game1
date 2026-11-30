import { MILL_BUILDING, TILE, type World } from "@/systems";
import type Phaser from "phaser";
import { RENDER_DEPTH } from "../renderDepth";
import { TERRAIN_TILE_SIZE as SIZE } from "../textures/terrainTileArt";
import { tileHash } from "../textures/worldTexture";

const KEY = "terrain:trail-snow";
const BANKS = [
  [
    [0, 1, 4],
    [2, 3, 4],
    [0, 12, 5],
    [2, 14, 2],
  ],
  [
    [11, 0, 5],
    [9, 2, 7],
    [12, 10, 4],
    [10, 12, 6],
  ],
  [
    [0, 4, 3],
    [1, 6, 5],
    [11, 13, 5],
    [13, 15, 3],
  ],
] as const;

function prepareTiles(scene: Phaser.Scene): boolean {
  if (scene.textures.exists(KEY)) return true;
  const canvas = document.createElement("canvas");
  canvas.width = SIZE * BANKS.length;
  canvas.height = SIZE;
  const g = canvas.getContext("2d");
  if (!g) return false;
  BANKS.forEach((banks, frame) => {
    for (const [x, y, width] of banks) {
      g.fillStyle = "#a6b8cb";
      g.fillRect(frame * SIZE + x, y, width, 1);
      g.fillStyle = "#c4d3df";
      g.fillRect(frame * SIZE + x + 1, Math.min(y + 1, SIZE - 1), width - 1, 1);
    }
  });
  return scene.textures.addCanvas(KEY, canvas) !== null;
}

/** Paints a light dusting on the existing trail tiles. Empty cells show the base art. */
export class TrailSnowView {
  private readonly map?: Phaser.Tilemaps.Tilemap;
  private readonly layer?: Phaser.Tilemaps.TilemapLayer;

  constructor(scene: Phaser.Scene, world: World) {
    if (!prepareTiles(scene)) return;
    const { tileSize, widthTiles, heightTiles } = world;
    const map = scene.make.tilemap({
      tileWidth: SIZE,
      tileHeight: SIZE,
      width: widthTiles,
      height: heightTiles,
    });
    const art = map.addTilesetImage(KEY, KEY, SIZE, SIZE);
    const layer = art && map.createBlankLayer(KEY, art);
    if (!layer) {
      map.destroy();
      return;
    }
    this.map = map;
    this.layer = layer
      .setScale(tileSize / SIZE)
      .setDepth(RENDER_DEPTH.trailSnow)
      .setVisible(false);
    const mill = MILL_BUILDING;
    world.tiles.forEach((tile, index) => {
      if (tile !== TILE.path) return;
      const x = index % widthTiles;
      const y = Math.floor(index / widthTiles);
      if (x >= mill.x0 && x <= mill.x1 && y >= mill.y0 && y <= mill.y1) return;
      const variant = Math.floor(tileHash(x, y, 51) * (BANKS.length + 1));
      if (variant < BANKS.length) layer.putTileAt(variant, x, y, false);
    });
  }

  sync(coverage: number): void {
    this.layer?.setVisible(coverage > 0.02).setAlpha(coverage * 0.82);
  }

  destroy(): void {
    this.map?.destroy();
  }
}
