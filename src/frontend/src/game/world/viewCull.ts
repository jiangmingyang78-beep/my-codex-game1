import Phaser from "phaser";

type Camera = Phaser.Cameras.Scene2D.Camera;
type Bounds = {
  frame: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
};

const paddedViews = new WeakMap<Camera, Bounds>();
const margin = 64;

export function worldPointVisible(
  camera: Camera,
  x: number,
  y: number,
): boolean {
  const frame = camera.scene.game.loop.frame;
  let bounds = paddedViews.get(camera);
  if (!bounds) {
    bounds = { frame: -1, left: 0, right: 0, top: 0, bottom: 0 };
    paddedViews.set(camera, bounds);
  }
  if (frame !== bounds.frame) {
    const view = camera.worldView;
    const rotation = camera as Camera & { rotation: number };
    const cos = Math.abs(Math.cos(rotation.rotation));
    const sin = Math.abs(Math.sin(rotation.rotation));
    const halfW = (cos * view.width + sin * view.height) * 0.5 + margin;
    const halfH = (sin * view.width + cos * view.height) * 0.5 + margin;
    bounds.left = view.centerX - halfW;
    bounds.right = view.centerX + halfW;
    bounds.top = view.centerY - halfH;
    bounds.bottom = view.centerY + halfH;
    bounds.frame = frame;
  }
  return (
    camera.worldView.width <= 0 ||
    (x >= bounds.left &&
      x <= bounds.right &&
      y >= bounds.top &&
      y <= bounds.bottom)
  );
}

/** Preserve Phaser depth ordering while keeping off-camera images out of batches. */
export function worldImage(
  scene: Phaser.Scene,
  x: number,
  y: number,
  key: string,
) {
  const image = new WorldImage(scene, x, y, key);
  scene.add.existing(image);
  return image;
}

class WorldImage extends Phaser.GameObjects.Image {
  override willRender(camera: Camera): boolean {
    return (
      worldPointVisible(camera, this.x, this.y) && super.willRender(camera)
    );
  }
}
