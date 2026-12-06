import type { RunState } from "@/core/types";
import art from "@/data/adventureSootstripeShrew.json";
import { TILE, type World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["sootstripe-shrew:crouch", "sootstripe-shrew:run"] as const;

export function createSootstripeShrewView(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
  reduced: boolean,
) {
  const shelter = world.objects.get(art.shelterId);
  if (shelter?.kind !== "story_prop") return null;
  const x = shelter.x + art.offset[0];
  const y = shelter.y + art.offset[1];
  const floorAt = (px: number) =>
    world.tiles[
      Math.floor(y / world.tileSize) * world.widthTiles +
        Math.floor(px / world.tileSize)
    ] === TILE.floor;
  if (!floorAt(x) || !floorAt(x + 11)) return null;
  for (const [i, key] of poses.entries()) {
    if (!scene.textures.exists(key)) {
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
  }
  const sprite = scene.add
    .image(x, y, poses[0])
    .setName(art.name)
    .setDepth(entityDepthAt(y + 2, world.heightTiles * world.tileSize))
    .setVisible(false);
  return {
    sync(
      state: Pick<
        RunState,
        "hero" | "phase" | "weather" | "elapsedSec" | "regionId"
      >,
    ): void {
      const visible =
        state.regionId === shelter.regionId &&
        state.phase === "day" &&
        (state.weather.weatherId === "clear" ||
          state.weather.weatherId === "light_snow") &&
        Math.hypot(state.hero.x - x, state.hero.y - y) >= 23;
      if (sprite.visible !== visible) sprite.setVisible(visible);
      if (!visible || reduced) return;
      // Linger at shelter, scurry out, then return; the loop follows game time.
      const elapsed = state.elapsedSec % 4;
      const step =
        elapsed < 1.7 || elapsed >= 3.3
          ? 0
          : Math.round(Math.max(0, 11 * (1 - Math.abs(elapsed - 2.5) / 0.8)));
      const pose =
        step > 0 && Math.floor(elapsed * 12) % 2 ? poses[1] : poses[0];
      if (sprite.texture.key !== pose) sprite.setTexture(pose);
      const returning = elapsed >= 2.5 && step > 0;
      if (sprite.flipX !== returning) sprite.setFlipX(returning);
      if (sprite.x !== x + step) sprite.setX(x + step);
    },
    destroy: () => sprite.destroy(),
  };
}
