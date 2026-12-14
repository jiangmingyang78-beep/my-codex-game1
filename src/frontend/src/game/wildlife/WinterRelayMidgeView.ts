import type { RunState } from "@/core/types";
import art from "@/data/adventureEmbertailMidge.json";
import type { World } from "@/systems/world/worldTypes";
import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import { entityDepthAt } from "../renderDepth";
import type { TextureGenerator } from "../textures/registerTextures";

const poses = ["embertail-midge:up", "embertail-midge:down"] as const;

export function createEmbertailMidge(
  scene: Phaser.Scene,
  world: World,
  gen: TextureGenerator,
  reduced: boolean,
) {
  const relay = world.objects.get(art.relayId);
  if (relay?.kind !== "relay_socket") return null;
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
  const x = relay.x + 12;
  const y = relay.y - 6;
  const sprite = scene.add
    .image(x, y, poses[0])
    .setName(art.name)
    .setDepth(entityDepthAt(relay.y + 4, world.heightTiles * world.tileSize))
    .setVisible(false);
  return {
    sync(
      state: Pick<
        RunState,
        "changesByObjectId" | "phase" | "weather" | "elapsedSec"
      >,
    ): void {
      const weather = state.weather.weatherId;
      const visible =
        state.phase === "night" &&
        (weather === "clear" || weather === "light_snow") &&
        state.changesByObjectId[relay.id]?.lit === true;
      if (sprite.visible !== visible) sprite.setVisible(visible);
      if (!visible || reduced) return;
      const time = state.elapsedSec;
      const pose = poses[Math.floor(time * 8) % poses.length];
      if (sprite.texture.key !== pose) sprite.setTexture(pose);
      sprite.setPosition(
        x + Math.round(4 * Math.sin(time * 2.7)),
        y + Math.round(3 * Math.sin(time * 4.1)),
      );
    },
    destroy: () => sprite.destroy(),
  };
}
