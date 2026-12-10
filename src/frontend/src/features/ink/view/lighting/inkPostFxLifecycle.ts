import { installSnowGpuTimer } from "@/game/dev/snowGpuTimer";
import Phaser from "phaser";
import { INK_POSTFX_KEY, InkWorldPostFX } from "./InkWorldPostFX";
import { ensureInkPaperLut } from "./inkPaperLut";
import { prewarmedInkPipeline } from "./inkShaderWarmup";

/** Attach the paper pass only while the world has an active ink effect. */
export function setInkPostFxActive(
  scene: Phaser.Scene,
  active: boolean,
): InkWorldPostFX | null {
  const renderer = scene.game.renderer;
  if (!(renderer instanceof Phaser.Renderer.WebGL.WebGLRenderer)) return null;
  const camera = scene.cameras.main;
  if (!camera) return null;
  const current = camera.getPostPipeline(INK_POSTFX_KEY);
  if (!active) {
    if (current instanceof InkWorldPostFX) {
      current.setProfileScene(null);
      camera.postPipelines.splice(camera.postPipelines.indexOf(current), 1);
      camera.hasPostPipeline = camera.postPipelines.length > 0;
    }
    return null;
  }
  if (renderer.contextLost) return null;
  if (current instanceof InkWorldPostFX) return current;
  const pipeline = prewarmedInkPipeline(renderer);
  if (!pipeline) return null;
  ensureInkPaperLut(scene);
  installSnowGpuTimer(scene);
  camera.postPipelines.push(pipeline);
  camera.hasPostPipeline = true;
  pipeline.gameObject = camera;
  pipeline.setProfileScene(scene);
  if (import.meta.env.DEV)
    void import("../../../../game/dev/inkShaderHmr").then(
      ({ trackInkShader }) => {
        if (camera.getPostPipeline(INK_POSTFX_KEY) === pipeline)
          trackInkShader(scene, pipeline);
      },
    );
  return pipeline;
}
