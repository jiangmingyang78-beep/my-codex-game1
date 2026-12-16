import { registerCanvasTexture } from "@/vfx/proceduralTextures";
import type Phaser from "phaser";
import type { TextureGenerator } from "../textures/registerTextures";

type Frames = readonly (readonly string[])[];
type WildlifeArt = { palette: Readonly<Partial<Record<string, string>>> } & (
  | { frames: Frames }
  | { poses: Frames }
);

export function registerWildlifePoses(
  scene: Phaser.Scene,
  gen: TextureGenerator,
  keys: readonly string[],
  art: WildlifeArt,
) {
  const frames = "frames" in art ? art.frames : art.poses;
  for (const [i, key] of keys.entries()) {
    if (scene.textures.exists(key)) continue;
    registerCanvasTexture(
      scene,
      key,
      gen.generate({
        key,
        pattern: frames[i].join("\n"),
        palette: art.palette,
        refine: false,
      }),
    );
  }
}
