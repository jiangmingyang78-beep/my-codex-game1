import type { RunState, Systems } from "@/core";
import type { World } from "@/systems/world/worldTypes";
import type Phaser from "phaser";
import type { TextureGenerator } from "../textures/registerTextures";
import { wildlifeRegistry } from "./wildlifeRegistry";

const registry = wildlifeRegistry(
  import.meta.glob("../wildlife/*.ts", { eager: true }),
);

export function createAdventureWildlife(
  scene: Phaser.Scene,
  world: World,
  balance: Systems["data"]["balance"],
  gen: TextureGenerator,
  reducedMotion: boolean,
) {
  const views = registry.map(({ create }) =>
    create(scene, world, balance, gen, reducedMotion),
  );
  return {
    sync(state: RunState) {
      for (const view of views) view?.sync(state);
    },
    destroy() {
      for (const view of views) view?.destroy();
    },
  };
}
