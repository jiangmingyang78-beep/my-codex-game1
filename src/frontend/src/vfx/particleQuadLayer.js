import Phaser from "phaser";
import { particleGlowStops, particleSoftStops, PT } from "./particlePresets.js";
import { createBrowserCanvas, radialCanvas } from "./vfxPrimitives.js";

const { getTintAppendFloatAlpha } = Phaser.Renderer.WebGL.Utils;

function createQuadLayer(scene, camera, depth, additive = false) {
  const image = scene.add.image(0, 0, "__WHITE").setDepth(depth).setVisible(false);
  const tintEffect = additive ? 3 : 0;
  const white = image.frame;
  const quads = [];
  const corners = new Float32Array(8);
  let count = 0;
  let visibleCount = 0;

  // Batch an entire depth band through Phaser's ordinary sprite pipeline.
  image.renderWebGL = (renderer, object, renderCamera) => {
    if (renderCamera !== camera) return;
    renderCamera.addToRenderList(object);
    const pipeline = renderer.pipelines.set(image.pipeline, object);
    const { scrollX, scrollY, matrix, renderRoundPixels, alpha } = camera;
    renderer.pipelines.preBatch(object);
    for (let i = 0; i < visibleCount; i++) {
      const { x, y, width, height, frame, tint, opacity } = quads[i];
      const left = x - scrollX;
      const top = y - scrollY;
      matrix.setQuad(left, top, left + width, top + height, renderRoundPixels, corners);
      const color = getTintAppendFloatAlpha(tint, opacity * alpha);
      const texture = frame.glTexture;
      if (pipeline.shouldFlush(6)) pipeline.flush();
      const unit = pipeline.setTexture2D(texture);
      pipeline.batchQuad(
        object, corners[0], corners[1], corners[2], corners[3],
        corners[4], corners[5], corners[6], corners[7],
        frame.u0, frame.v0, frame.u1, frame.v1,
        color, color, color, color, tintEffect, texture, unit,
      );
    }
    renderer.pipelines.postBatch(object);
  };

  return {
    put(x, y, width, height, tint, opacity, frame = white) {
      if (width <= 0 || height <= 0 || opacity <= 0) return;
      const quad = quads[count] ?? (quads[count] = {});
      quad.x = x;
      quad.y = y;
      quad.width = width;
      quad.height = height;
      quad.tint = tint;
      quad.opacity = Math.min(1, opacity);
      quad.frame = frame;
      count++;
    },
    finish() {
      visibleCount = count;
      image.setVisible(count > 0);
      count = 0;
    },
    destroy() {
      image.destroy();
    },
  };
}

export function createParticleQuadLayers(scene, camera, key, bodyDepth, glowDepth, depths) {
  const textures = new Map();
  function staticFrame(suffix, canvas) {
    const textureKey = key + suffix;
    const texture = scene.textures.addCanvas(textureKey, canvas);
    texture.setFilter(Phaser.Textures.FilterMode.LINEAR);
    textures.set(canvas, { textureKey, frame: texture.get() });
    return texture.get();
  }

  const body = createQuadLayer(scene, camera, bodyDepth);
  const glow = createQuadLayer(scene, camera, glowDepth, true);
  const camp = createQuadLayer(scene, camera, depths.campHalo, true);
  const snow = createQuadLayer(scene, camera, depths.fallingSnow);
  const ambient = createQuadLayer(scene, camera, depths.ambientParticles);
  const ambientGlow = createQuadLayer(scene, camera, depths.ambientGlow, true);
  const layers = [body, glow, camp, snow, ambient, ambientGlow];
  const mist = staticFrame(":mist", radialCanvas(createBrowserCanvas, "#fff", 24, particleSoftStops));
  const halo = staticFrame(":halo", radialCanvas(createBrowserCanvas, "#fff", 32, particleGlowStops));
  const painter = (layer, frame) => ({
    rect: layer.put,
    sprite: (p, x, y, side, opacity) =>
      layer.put(x, y, side, side, p.ramp.packed[0], opacity, p.type === PT.smoke || p.type === PT.puff ? mist : frame),
  });

  return {
    body: painter(body, mist),
    glow: painter(glow, halo),
    snow: painter(snow, mist),
    ambient: painter(ambient, mist),
    ambientGlow: painter(ambientGlow, halo),
    prepareCamp(canvas) {
      return textures.get(canvas)?.frame ?? staticFrame(":camp:" + textures.size, canvas);
    },
    camp(x, y, radius, opacity, frame) {
      x = Math.round(x);
      y = Math.round(y);
      radius = Math.round(radius);
      camp.put(x, y, radius, radius, 0xffffff, opacity, frame);
    },
    finish() {
      for (const layer of layers) layer.finish();
    },
    destroy() {
      for (const layer of layers) layer.destroy();
      for (const { textureKey } of textures.values()) scene.textures.remove(textureKey);
    },
  };
}
