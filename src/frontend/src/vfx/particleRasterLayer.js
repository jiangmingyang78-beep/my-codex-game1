import { registerCanvasTexture } from "./proceduralTextures.js";
import { PT } from "./particlePresets.js";
import { context2d, createBrowserCanvas } from "./vfxPrimitives.js";

const ADD_BLEND = 1;

export function viewBounds(camera, out) {
  const { x, y, width, height } = camera.worldView;
  const cos = Math.abs(Math.cos(camera.rotation));
  const sin = Math.abs(Math.sin(camera.rotation));
  const halfW = (width * cos + height * sin) / 2;
  const halfH = (height * cos + width * sin) / 2;
  out.x = Math.floor(x + width / 2 - halfW) - 8;
  out.y = Math.floor(y + height / 2 - halfH) - 8;
  out.width = Math.max(1, Math.ceil(2 * halfW)) + 17;
  out.height = Math.max(1, Math.ceil(2 * halfH)) + 17;
  return out;
}

export function createLayer(scene, key, depth, additive) {
  const canvas = createBrowserCanvas(1, 1);
  context2d(canvas, { willReadFrequently: true });
  const { texture } = registerCanvasTexture(scene, key, { canvas });
  const image = scene.add.image(0, 0, key).setOrigin(0).setDepth(depth);
  image.setVisible(false);
  if (additive) image.setBlendMode(ADD_BLEND);
  return { key, texture, image, additive, populated: false };
}

export function paintLayer(layer, view, populated, paint, effects, strength = 0) {
  if (!populated && !layer.populated) return;
  const { texture, image } = layer;
  image.setVisible(Boolean(populated));
  layer.populated = Boolean(populated);
  if (!populated) return;
  if (texture.width !== view.width || texture.height !== view.height) {
    texture.setSize(view.width, view.height);
    image.setSizeToFrame().setOrigin(0);
  }
  image.setPosition(view.x, view.y);
  const context = texture.getContext();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, texture.width, texture.height);
  context.save();
  context.translate(-view.x, -view.y);
  context.imageSmoothingEnabled = true;
  if (layer.additive) context.globalCompositeOperation = "lighter";
  try {
    paint(context, effects, strength);
  } finally {
    context.restore();
  }
}

// Cull before painting and keep the combat backing texture in stable size buckets.
export function collectVisibleEffects(view, particles, rings, combat, ambient, farSnow, nearSnow) {
  combat.particles.length = combat.rings.length = ambient.length = 0;
  farSnow.length = nearSnow.length = 0;
  const viewCenterX = view.x + view.width / 2;
  const viewCenterY = view.y + view.height / 2;
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
  const viewRight = view.x + view.width, viewBottom = view.y + view.height;
  for (const p of particles) {
    const y = p.y - p.z;
    if (p.snowDepth) {
      const far = p.snowDepth === 1;
      // Cancel part of the camera travel for distant snow without moving the simulated particle.
      const offset = far ? .38 : .10;
      p.snowDrawX = p.x + (viewCenterX - p.snowOriginX) * offset;
      p.snowDrawY = y + (viewCenterY - p.snowOriginY) * offset;
      if (visible(view, p.snowDrawX, p.snowDrawY, 2))
        (far ? farSnow : nearSnow).push(p);
      continue;
    }
    const ground = p.type === PT.debris || p.type === PT.ripple ? Math.abs(p.z) : 0;
    const tail = .1 * Math.max(Math.abs(p.dx), Math.abs(p.dy - p.dz), Math.abs(p.dz));
    const margin = Math.max(6, 3 * Math.max(p.s0, p.s1), tail) + ground + 3;
    if (!visible(view, p.x, y, margin)) continue;
    if (p.amb || p.type === PT.ember || p.type === PT.smoke) ambient.push(p);
    else {
      combat.particles.push(p);
      left = Math.min(left, p.x - margin); right = Math.max(right, p.x + margin);
      top = Math.min(top, y - margin); bottom = Math.max(bottom, y + margin);
    }
  }
  for (const ring of rings) {
    if (!visible(view, ring.x, ring.y, 40)) continue;
    combat.rings.push(ring);
    left = Math.min(left, ring.x - 40); right = Math.max(right, ring.x + 40);
    top = Math.min(top, ring.y - 40); bottom = Math.max(bottom, ring.y + 40);
  }
  const x = Math.max(view.x, Math.floor(left)), y = Math.max(view.y, Math.floor(top));
  const w = Math.min(viewRight, Math.ceil(right)) - x, h = Math.min(viewBottom, Math.ceil(bottom)) - y;
  if (!(w > 0 && h > 0)) return false;
  const out = combat.view;
  out.width = Math.min(view.width, Math.ceil(w / 128) * 128);
  out.height = Math.min(view.height, Math.ceil(h / 128) * 128);
  out.x = Math.min(x, viewRight - out.width);
  out.y = Math.min(y, viewBottom - out.height);
  return true;
}

export function visible(view, x, y, margin) {
  return x >= view.x - margin && x <= view.x + view.width + margin &&
    y >= view.y - margin && y <= view.y + view.height + margin;
}
