import { installSnowGpuTimer } from "@/game/dev/snowGpuTimer";
import Phaser from "phaser";
import { INK_POSTFX_KEY, InkWorldPostFX } from "./InkWorldPostFX";
import { ensureInkPaperLut } from "./inkPaperLut";

/** Attach the paper pass only while the world has an active ink effect. */
export function setInkPostFxActive(
  scene: Phaser.Scene,
  active: boolean,
): InkWorldPostFX | null {
  const renderer = scene.game.renderer;
  if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return null;
  const camera = scene.cameras.main;
  const current = camera.getPostPipeline(INK_POSTFX_KEY);
  if (!active) {
    if (current instanceof InkWorldPostFX) {
      current.setProfileScene(null);
      camera.removePostPipeline(INK_POSTFX_KEY);
    }
    return null;
  }
  if (renderer.contextLost) return null;
  if (current instanceof InkWorldPostFX) return current;
  ensureInkPaperLut(scene);
  installSnowGpuTimer(scene);
  renderer.pipelines.addPostPipeline(INK_POSTFX_KEY, InkWorldPostFX);
  camera.setPostPipeline(INK_POSTFX_KEY);
  const pipeline = camera.getPostPipeline(INK_POSTFX_KEY);
  if (!(pipeline instanceof InkWorldPostFX)) return null;
  pipeline.setProfileScene(scene);
  if (!pipeline.hasBooted) pipeline.bootFX();
  if (import.meta.env.DEV)
    void import("../../../../game/dev/inkShaderHmr").then(
      ({ trackInkShader }) => {
        if (camera.getPostPipeline(INK_POSTFX_KEY) === pipeline)
          trackInkShader(scene, pipeline);
      },
    );
  return pipeline;
}
