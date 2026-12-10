import Phaser from "phaser";

/** A read-only canvas texture needs a frame and upload, without a CPU pixel snapshot. */
export function staticCanvasTexture(
  manager: Phaser.Textures.TextureManager,
  key: string,
  canvas: HTMLCanvasElement,
): Phaser.Textures.Texture | null {
  const texture = manager.create(key, canvas);
  if (!texture) return null;
  texture.add("__BASE", 0, 0, 0, canvas.width, canvas.height);
  manager.emit(Phaser.Textures.Events.ADD, key, texture);
  manager.emit(Phaser.Textures.Events.ADD_KEY + key, texture);
  return texture;
}
