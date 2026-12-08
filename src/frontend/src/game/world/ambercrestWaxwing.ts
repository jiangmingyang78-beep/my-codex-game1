import type { RunState } from "@/core/types";
import art from "@/data/adventureAmbercrestWaxwing.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["ambercrest-waxwing:watch", "ambercrest-waxwing:peck"] as const;

export function createAmbercrestWaxwing(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
) {
  const [tx, ty] = art.tree;
  const [px, py] = art.perch;
  const row = world.widthTiles;
  const berry = world.objects.get(art.forageNode);
  if (
    world.tiles[ty * row + tx] !== TILE.tree ||
    world.tiles[py * row + px] !== TILE.snow ||
    berry?.itemId !== "berry" ||
    berry.x !== (tx + 0.5) * world.tileSize ||
    berry.y !== (ty + 2.5) * world.tileSize
  )
    return null;

  for (const [i, key] of poses.entries()) {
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

  const x = (px + 0.5) * world.tileSize;
  const y = (py + 0.75) * world.tileSize;
  const sprite = scene.add
    .image(x, y, poses[0])
    .setName(art.name)
    .setOrigin(0.5, 1)
    .setDepth(entityDepthAt(y, world.heightTiles * world.tileSize))
    .setVisible(false);

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  return {
    sync(
      state: Pick<
        RunState,
        "regionId" | "phase" | "weather" | "elapsedSec" | "changesByObjectId"
      >,
    ) {
      const visible =
        state.regionId === berry.regionId &&
        state.phase === "day" &&
        !state.changesByObjectId[berry.id]?.gathered &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow");
      if (sprite.visible !== visible) sprite.setVisible(visible);
      if (!visible) return;
      const pecking = !motion.matches && state.elapsedSec % 3 < 0.7;
      const key = pecking ? poses[1] : poses[0];
      if (sprite.texture.key !== key) sprite.setTexture(key);
    },
    destroy: () => sprite.destroy(),
  };
}
