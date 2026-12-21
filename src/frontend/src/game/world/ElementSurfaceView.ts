import type { GameEvent } from "@/core/types";
import {
  DUAL_MASK_COUNT,
  DUAL_OVERLAYS,
  getAffectedDualCells,
  getLayeredDualMasks,
} from "@/systems/world/dualGrid";
import { TILE, type World } from "@/systems/world/worldTypes";
import type Phaser from "phaser";
import { RENDER_DEPTH } from "../renderDepth";
import { snowVariantAt } from "../textures/snowVariants";
import { TERRAIN_TEXTURE } from "../textures/terrainTextures";
import {
  TERRAIN_TILE_SIZE,
  isSnowBaseTile,
  isTerrainMaskPixel,
} from "../textures/terrainTileArt";
import { ElementMarks } from "./ElementMarks";

const WATER = DUAL_OVERLAYS.indexOf("water");
const ICE = DUAL_OVERLAYS.indexOf("ice");

/** A viewport-culled tilemap whose contents change only on element events. */
export class ElementSurfaceView {
  private readonly marks: ElementMarks;
  private readonly map: Phaser.Tilemaps.Tilemap;
  private readonly layers: Phaser.Tilemaps.TilemapLayer[];
  private readonly dualWidth: number;
  private readonly dirty = new Set<number>();
  private readonly dirtyEmbers = new Set<number>();
  private readonly embers = new Map<number, Phaser.GameObjects.Image>();

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly world: World,
    separateSnow: boolean,
  ) {
    const { tileSize, widthTiles, heightTiles } = world;
    this.marks = new ElementMarks(tileSize, world);
    this.dualWidth = widthTiles + 1;
    this.map = scene.make.tilemap({
      tileWidth: TERRAIN_TILE_SIZE,
      tileHeight: TERRAIN_TILE_SIZE,
      width: this.dualWidth,
      height: heightTiles + 1,
    });
    const lit = separateSnow && scene.lights.active;
    const tileset = this.map.addTilesetImage(
      TERRAIN_TEXTURE.transitions,
      TERRAIN_TEXTURE.transitions,
      TERRAIN_TILE_SIZE,
      TERRAIN_TILE_SIZE,
    );
    if (!tileset) throw new Error("Missing baked terrain transitions.");
    this.layers = DUAL_OVERLAYS.map((surface) => {
      const layer = this.map.createBlankLayer(
        surface,
        tileset,
        -tileSize / 2,
        -tileSize / 2,
      );
      if (!layer) throw new Error(`Cannot create terrain layer ${surface}.`);
      if (lit) layer.setPipeline("Light2D");
      return layer
        .setScale(tileSize / TERRAIN_TILE_SIZE)
        .setDepth(RENDER_DEPTH.terrain[surface]);
    });

    const snowIndex = DUAL_MASK_COUNT * DUAL_OVERLAYS.length;
    let snow: Phaser.Tilemaps.TilemapLayer | null = null;
    if (separateSnow) {
      const snowTileset = this.map.addTilesetImage(
        TERRAIN_TEXTURE.snowVariants,
        TERRAIN_TEXTURE.snowVariants,
        TERRAIN_TILE_SIZE,
        TERRAIN_TILE_SIZE,
        0,
        0,
        snowIndex,
      );
      if (!snowTileset) throw new Error("Missing baked snow.");
      snow = this.map.createBlankLayer("snow", snowTileset);
      if (!snow) throw new Error("Cannot create snow layer.");
      snow
        .setScale(tileSize / TERRAIN_TILE_SIZE)
        .setDepth(RENDER_DEPTH.snowBase);
      if (lit) snow.setPipeline("Light2D");
    }
    for (let i = 0; i < world.tiles.length; i++) {
      const tile = world.tiles[i];
      const paintSnow = snow && isSnowBaseTile(tile);
      if (!paintSnow && tile !== TILE.ice) continue;
      const x = i % widthTiles;
      const y = Math.floor(i / widthTiles);
      if (snow && paintSnow)
        snow.putTileAt(
          snowIndex + snowVariantAt(x, y, world.arena?.seed),
          x,
          y,
          false,
        );
      if (tile === TILE.ice) this.invalidate(x, y);
    }
    this.flush();
  }

  apply(event: GameEvent): void {
    const changed = this.marks.apply(event);
    if (!changed) return;
    const { x, y } = changed;
    this.invalidate(x, y);
    this.dirtyEmbers.add(y * this.world.widthTiles + x);
  }

  private invalidate(gx: number, gy: number): void {
    for (const { x, y } of getAffectedDualCells(gx, gy))
      this.dirty.add(y * this.dualWidth + x);
  }

  private levelAt(x: number, y: number): 0 | 1 | 2 | 3 {
    const mark = this.marks.at(x, y);
    if (mark === "burning" || mark === "scorched") return 1;
    if (mark === "melted") return 2;
    return mark === "frost" ||
      this.world.tiles[y * this.world.widthTiles + x] === TILE.ice
      ? 3
      : 0;
  }

  private readonly sampleLevel = (x: number, y: number) => this.levelAt(x, y);

  flush(): void {
    for (const cell of this.dirty) {
      const x = cell % this.dualWidth;
      const y = Math.floor(cell / this.dualWidth);
      // Higher materials also contribute to the substrate at a mixed edge.
      const masks = getLayeredDualMasks(x, y, this.world, this.sampleLevel);
      for (let i = 0; i < this.layers.length; i++) {
        const layer = this.layers[i];
        const mask = (masks >> (4 * i)) & (DUAL_MASK_COUNT - 1);
        const current = layer.getTileAt(x, y);
        if (mask) {
          const index = i * DUAL_MASK_COUNT + mask;
          if (current?.index !== index) layer.putTileAt(index, x, y, false);
        } else if (current) {
          layer.removeTileAt(x, y, true, false);
        }
      }
    }
    this.dirty.clear();
    for (const cell of this.dirtyEmbers) this.syncEmbers(cell);
    this.dirtyEmbers.clear();
  }

  /** Read the last flush, including ice drawn above the water substrate. */
  isWaterPixel(x: number, y: number): boolean {
    const { tileSize } = this.world;
    // Dual cells start half a tile before the origin. Sample pixel centers.
    const u = (x + 0.5) / tileSize + 0.5;
    const v = (y + 0.5) / tileSize + 0.5;
    const cx = Math.floor(u);
    const cy = Math.floor(v);
    const water = this.layers[WATER].getTileAt(cx, cy);
    if (!water) return false;
    const px = Math.floor((u - cx) * TERRAIN_TILE_SIZE);
    const py = Math.floor((v - cy) * TERRAIN_TILE_SIZE);
    if (!isTerrainMaskPixel(water.index % DUAL_MASK_COUNT, px, py))
      return false;
    const ice = this.layers[ICE].getTileAt(cx, cy);
    return !ice || !isTerrainMaskPixel(ice.index % DUAL_MASK_COUNT, px, py);
  }

  private syncEmbers(cell: number): void {
    const { widthTiles, tileSize } = this.world;
    const x = cell % widthTiles;
    const y = Math.floor(cell / widthTiles);
    const mark = this.marks.at(x, y);
    const image = this.embers.get(cell);
    if (mark !== "burning" && mark !== "scorched") {
      image?.destroy();
      this.embers.delete(cell);
      return;
    }
    const frame = mark === "burning" ? 1 : 0;
    if (image) image.setFrame(frame);
    else {
      this.embers.set(
        cell,
        this.scene.add
          .image(
            (x + 0.5) * tileSize,
            (y + 0.5) * tileSize,
            TERRAIN_TEXTURE.embers,
            frame,
          )
          .setScale(tileSize / TERRAIN_TILE_SIZE)
          .setDepth(RENDER_DEPTH.terrainEmbers),
      );
    }
  }

  destroy(): void {
    this.map.destroy();
    for (const image of this.embers.values()) image.destroy();
    this.embers.clear();
  }
}
