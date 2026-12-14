import type { RunState } from "@/core/types";
import nuthatchArt from "@/data/adventureFrostbarkNuthatch.json";
import porcupineArt from "@/data/adventureFrostquillPorcupine.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

interface CritterArt {
  readonly name: string;
  readonly region: string;
  readonly tree: readonly number[];
  readonly frames: readonly (readonly string[])[];
  readonly palette: Readonly<Record<string, string>>;
}

function createTreeCritter(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
  reducedMotion: boolean,
  art: CritterArt,
  keys: readonly [string, string],
  opts: {
    requireSnowEast?: boolean;
    phase: "day" | "night";
    offsetX: number;
    offsetY: number;
    roundPos?: boolean;
    depthOffset?: number;
    cycleSec: number;
    altWindowSec: number;
    altOffsetY?: number;
  },
) {
  const [tx, ty] = art.tree;
  const idx = ty * world.widthTiles + tx;
  if (
    world.tiles[idx] !== TILE.tree ||
    (opts.requireSnowEast && world.tiles[idx + 1] !== TILE.snow)
  )
    return null;
  for (const [i, key] of keys.entries()) {
    if (scene.textures.exists(key)) continue;
    registerCanvasTexture(
      scene,
      key,
      gen.generate({
        key,
        pattern: art.frames[i].join("\n"),
        palette: art.palette,
        refine: false,
      }),
    );
  }
  const rawX = (tx + opts.offsetX) * world.tileSize;
  const rawY = (ty + opts.offsetY) * world.tileSize;
  const x = opts.roundPos ? Math.round(rawX) : rawX;
  const y = opts.roundPos ? Math.round(rawY) : rawY;
  const sprite = scene.add
    .image(x, y, keys[0])
    .setName(art.name)
    .setOrigin(0.5, 1)
    .setDepth(
      entityDepthAt(
        y + (opts.depthOffset ?? 0),
        world.heightTiles * world.tileSize,
      ),
    )
    .setVisible(false);

  return {
    sync(
      state: Pick<RunState, "regionId" | "phase" | "weather" | "elapsedSec">,
    ) {
      const visible =
        state.regionId === art.region &&
        state.phase === opts.phase &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow");
      if (sprite.visible !== visible) sprite.setVisible(visible);
      if (!visible || reducedMotion) return;
      const alt = state.elapsedSec % opts.cycleSec < opts.altWindowSec;
      const key = alt ? keys[1] : keys[0];
      if (sprite.texture.key !== key) {
        sprite.setTexture(key);
        if (opts.altOffsetY) sprite.setY(alt ? y + opts.altOffsetY : y);
      }
    },
    destroy: () => sprite.destroy(),
  };
}

export function createFrostbarkNuthatch(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
  reducedMotion: boolean,
) {
  return createTreeCritter(
    scene,
    world,
    gen,
    reducedMotion,
    nuthatchArt,
    ["frostbark-nuthatch:perch", "frostbark-nuthatch:creep"],
    {
      phase: "day",
      offsetX: 0.95,
      offsetY: 0.5,
      roundPos: true,
      depthOffset: 2,
      cycleSec: 5,
      altWindowSec: 1.7,
      altOffsetY: 4,
    },
  );
}

export function createFrostquillPorcupine(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
  reducedMotion: boolean,
) {
  return createTreeCritter(
    scene,
    world,
    gen,
    reducedMotion,
    porcupineArt,
    ["frostquill-porcupine:watch", "frostquill-porcupine:gnaw"],
    {
      requireSnowEast: true,
      phase: "night",
      offsetX: 1.25,
      offsetY: 0.6,
      cycleSec: 4,
      altWindowSec: 1.2,
    },
  );
}
