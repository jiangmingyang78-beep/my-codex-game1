import Phaser from "phaser";
import { light2DEnabled } from "./registerTextures";

const PIPELINE = "HeroLight2D";
const mirroredNormals = new WeakMap<
  Phaser.Textures.Texture,
  Phaser.Textures.TextureSource
>();

/** Phaser flips the sprite UVs; the corresponding normal also needs its X sign flipped. */
class HeroLightPipeline extends Phaser.Renderer.WebGL.Pipelines.LightPipeline {
  override getNormalMap(gameObject?: Phaser.GameObjects.GameObject) {
    if (gameObject instanceof Phaser.GameObjects.Sprite && gameObject.flipX) {
      const mirror = mirroredNormals.get(gameObject.texture);
      if (mirror?.glTexture) return mirror.glTexture;
    }
    return super.getNormalMap(gameObject);
  }
}

export function registerHeroLighting(scene: Phaser.Scene): void {
  if (!light2DEnabled(scene)) return;
  const renderer = scene.game.renderer;
  if ("pipelines" in renderer && !renderer.pipelines.has(PIPELINE)) {
    renderer.pipelines.add(
      PIPELINE,
      new HeroLightPipeline({ game: scene.game }),
    );
  }
}

export function setHeroLighting(hero: Phaser.GameObjects.Sprite): void {
  const { texture } = hero;
  const diffuse = texture.source[0];
  const normal = texture.dataSource[0]?.source;
  if (
    !(normal instanceof HTMLImageElement) ||
    normal.naturalWidth !== diffuse.width ||
    normal.naturalHeight !== diffuse.height
  ) {
    hero.resetPipeline();
    return;
  }

  if (!mirroredNormals.has(texture)) {
    const canvas = document.createElement("canvas");
    canvas.width = diffuse.width;
    canvas.height = diffuse.height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas 2D is unavailable for hero normals.");
    context.drawImage(normal, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    for (let p = 0; p < pixels.data.length; p += 4) {
      if (pixels.data[p + 3]) pixels.data[p] = 255 - pixels.data[p];
    }
    context.putImageData(pixels, 0, 0);
    // Give Phaser ownership of the extra upload, including context recovery and disposal.
    const index = texture.dataSource.length;
    texture.setDataSource(canvas);
    texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    mirroredNormals.set(texture, texture.dataSource[index]);
  }
  hero.setPipeline(PIPELINE);
}
